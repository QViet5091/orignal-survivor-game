import type { Sound } from 'phaser';
import { settings } from '../settings';

/**
 * Âm thanh và nhạc nền tạo bằng code (Web Audio API), không cần tệp âm thanh.
 * Muốn dùng tệp thật: giữ nguyên các lời gọi audio.sfx('tên') và audio.music('tên') trong game,
 * chỉ thay phần bên trong hai hàm đó bằng this.sound.play(...) của Phaser.
 */

export type SfxName =
    | 'hit' | 'kill' | 'shoot' | 'throw' | 'aura' | 'hurt' | 'levelUp' | 'select' | 'click'
    | 'bossSpawn' | 'bossDie' | 'win' | 'lose' | 'enemyShot' | 'ring' | 'warn';

export type MusicName = 'menu' | 'game' | 'boss';

interface TrackDef {
    bpm: number;
    root: number; // tần số nốt gốc (Hz)
    chords: number[][]; // mỗi hợp âm là các nốt tính bằng nửa cung so với nốt gốc; mỗi hợp âm kéo dài 8 bước (nốt 16)
    bassEvery: number; // đánh bè bass mỗi bao nhiêu bước
    bassType: OscillatorType;
    bassVol: number;
    leadEvery: number; // 0 là tắt bè giai điệu
    leadOrder: number[]; // thứ tự các nốt của hợp âm khi rải
    leadOctave: number; // cộng thêm bấy nhiêu nửa cung (12 là một quãng tám)
    leadType: OscillatorType;
    leadVol: number;
    kick: boolean;
    snare: boolean;
    hat: boolean;
}

// Am - F - C - G (so với nốt A)
const CHORDS_A: number[][] = [[0, 3, 7], [-4, 0, 3], [3, 7, 10], [-2, 2, 5]];
// Em - C - D - B (so với nốt E)
const CHORDS_E: number[][] = [[0, 3, 7], [-4, 0, 3], [-2, 2, 5], [-1, 3, 6]];

const TRACKS: Record<MusicName, TrackDef> = {
    menu: {
        bpm: 78, root: 110, chords: CHORDS_A,
        bassEvery: 4, bassType: 'triangle', bassVol: 0.16,
        leadEvery: 2, leadOrder: [0, 1, 2, 1], leadOctave: 24, leadType: 'sine', leadVol: 0.06,
        kick: false, snare: false, hat: false,
    },
    game: {
        bpm: 128, root: 110, chords: CHORDS_A,
        bassEvery: 2, bassType: 'sawtooth', bassVol: 0.09,
        leadEvery: 1, leadOrder: [0, 2, 1, 2], leadOctave: 24, leadType: 'triangle', leadVol: 0.07,
        kick: true, snare: true, hat: true,
    },
    boss: {
        bpm: 152, root: 82.41, chords: CHORDS_E,
        bassEvery: 2, bassType: 'sawtooth', bassVol: 0.11,
        leadEvery: 1, leadOrder: [0, 1, 2, 1], leadOctave: 24, leadType: 'square', leadVol: 0.04,
        kick: true, snare: true, hat: true,
    },
};

/** Khoảng cách tối thiểu (ms) giữa hai lần phát cùng một âm, để các tiếng đánh dồn dập không thành tạp âm. */
const MIN_GAP_MS: Partial<Record<SfxName, number>> = {
    hit: 30, kill: 40, shoot: 70, throw: 120, aura: 200, hurt: 150, enemyShot: 90, ring: 300, warn: 300,
};

/** Âm quan trọng luôn được phát, không bị giới hạn số tiếng cùng lúc. */
const IMPORTANT: ReadonlySet<SfxName> = new Set<SfxName>([
    'levelUp', 'hurt', 'bossSpawn', 'bossDie', 'win', 'lose', 'select', 'click',
]);

const MAX_VOICES = 14; // số tiếng hiệu ứng thường được phát cùng lúc
const XP_SEMITONES = [0, 2, 4, 7, 9, 12, 14, 16]; // thang âm của tiếng nhặt XP khi nhặt liên tiếp

class AudioManager {
    private ctx: AudioContext | null = null;
    private sfxGain: GainNode | null = null;
    private musicGain: GainNode | null = null;
    private noiseBuffer: AudioBuffer | null = null;
    private voices = 0;
    private lastPlayed: Partial<Record<SfxName, number>> = {};
    private lastXpAt = -1e9;

    private musicName: MusicName | null = null;
    private track: TrackDef | null = null;
    private timer: number | null = null;
    private nextTime = 0;
    private step = 0;
    private ducked = false;

    /** Gọi một lần khi khởi động. Nếu trình duyệt không có Web Audio thì game chạy im lặng. */
    init(manager: Sound.BaseSoundManager): void {
        if (this.ctx) return;
        const wa = manager as Sound.WebAudioSoundManager;
        if (!wa.context || !wa.destination) return;

        const ctx = wa.context;
        this.ctx = ctx;

        // Chuỗi: sfx/nhạc -> bộ nén (chống rè) -> đầu vào của Phaser (chịu âm lượng chung và tắt tiếng)
        const comp = ctx.createDynamicsCompressor();
        comp.connect(wa.destination);
        this.sfxGain = ctx.createGain();
        this.musicGain = ctx.createGain();
        this.sfxGain.connect(comp);
        this.musicGain.connect(comp);

        const len = ctx.sampleRate;
        this.noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = this.noiseBuffer.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

        this.refreshVolumes();
    }

    /** Gọi sau lần bấm đầu tiên của người chơi (trình duyệt chặn âm thanh cho tới lúc đó). */
    unlock(): void {
        if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume();
    }

    /** Đọc lại âm lượng nhạc và hiệu ứng từ settings. */
    refreshVolumes(): void {
        if (!this.ctx || !this.sfxGain || !this.musicGain) return;
        this.sfxGain.gain.value = settings.sfx;
        this.musicGain.gain.setTargetAtTime(settings.music * (this.ducked ? 0.35 : 1), this.ctx.currentTime, 0.05);
    }

    /** Hạ nhỏ nhạc nền (ví dụ khi tạm dừng). */
    duck(on: boolean): void {
        this.ducked = on;
        this.refreshVolumes();
    }

    // ---------- Hiệu ứng âm thanh ----------

    sfx(name: SfxName): void {
        const ctx = this.ctx;
        if (!ctx || ctx.state !== 'running') return;

        const nowMs = performance.now();
        const gap = MIN_GAP_MS[name] ?? 0;
        if (nowMs - (this.lastPlayed[name] ?? -1e9) < gap) return;
        if (!IMPORTANT.has(name) && this.voices >= MAX_VOICES) return;
        this.lastPlayed[name] = nowMs;

        const t = ctx.currentTime;
        const r = 0.92 + Math.random() * 0.16; // biến thiên cao độ nhẹ để đỡ lặp
        switch (name) {
            case 'hit':
                this.noise(t, 0.05, 0.2, 'bandpass', 2200 * r);
                this.tone(t, 260 * r, 0.05, 'square', 0.1, 120);
                break;
            case 'kill':
                this.tone(t, 340, 0.14, 'triangle', 0.2, 70);
                this.noise(t, 0.09, 0.14, 'lowpass', 1500, 300);
                break;
            case 'shoot':
                this.tone(t, 820 * r, 0.09, 'sawtooth', 0.06, 320);
                break;
            case 'throw':
                this.noise(t, 0.2, 0.12, 'bandpass', 400, 1800);
                break;
            case 'aura':
                this.tone(t, 150, 0.18, 'sine', 0.1, 80);
                break;
            case 'hurt':
                this.tone(t, 190, 0.22, 'sawtooth', 0.2, 55);
                this.noise(t, 0.12, 0.16, 'lowpass', 900, 200);
                break;
            case 'levelUp':
                [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
                    this.tone(t + i * 0.09, f, 0.24, 'triangle', 0.18);
                    this.tone(t + i * 0.09, f * 2, 0.18, 'sine', 0.05);
                });
                this.noise(t + 0.3, 0.3, 0.04, 'highpass', 6000);
                break;
            case 'select':
                this.tone(t, 600, 0.07, 'square', 0.09, 900);
                break;
            case 'click':
                this.tone(t, 480, 0.05, 'square', 0.08, 360);
                break;
            case 'bossSpawn':
                this.tone(t, 70, 1.0, 'sawtooth', 0.2, 45);
                this.tone(t, 74, 1.0, 'sawtooth', 0.16, 48);
                this.noise(t, 0.9, 0.16, 'lowpass', 400, 120);
                break;
            case 'bossDie':
                this.noise(t, 0.8, 0.3, 'lowpass', 2500, 120);
                this.tone(t, 220, 0.7, 'sawtooth', 0.2, 40);
                break;
            case 'win':
                [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
                    this.tone(t + i * 0.14, f, i === 4 ? 0.8 : 0.3, 'triangle', 0.2);
                });
                break;
            case 'lose':
                [392, 329.63, 261.63, 196].forEach((f, i) => {
                    this.tone(t + i * 0.28, f, 0.45, 'sawtooth', 0.1, f * 0.95);
                });
                break;
            case 'enemyShot':
                this.tone(t, 460, 0.1, 'sine', 0.08, 260);
                break;
            case 'ring':
                this.tone(t, 110, 0.35, 'sawtooth', 0.1, 70);
                this.noise(t, 0.25, 0.07, 'lowpass', 800, 200);
                break;
            case 'warn':
                this.tone(t, 880, 0.12, 'square', 0.08);
                this.tone(t + 0.14, 880, 0.12, 'square', 0.08);
                break;
        }
    }

    /** Tiếng nhặt XP: càng nhặt liên tiếp (combo) càng cao theo một thang âm. */
    xp(combo: number): void {
        const ctx = this.ctx;
        if (!ctx || ctx.state !== 'running') return;
        const nowMs = performance.now();
        if (nowMs - this.lastXpAt < 20) return;
        if (this.voices >= MAX_VOICES) return;
        this.lastXpAt = nowMs;

        const semis = XP_SEMITONES[Math.min(combo, XP_SEMITONES.length - 1)];
        const f = 880 * Math.pow(2, semis / 12);
        const t = ctx.currentTime;
        this.tone(t, f, 0.09, 'sine', 0.09, f * 1.02);
        this.tone(t, f * 2, 0.06, 'triangle', 0.025);
    }

    // ---------- Nhạc nền ----------

    /** Phát nhạc nền theo tên. Gọi lại với cùng tên thì không làm gì. */
    music(name: MusicName): void {
        if (!this.ctx || this.musicName === name) return;
        this.stopMusic();
        this.musicName = name;
        this.track = TRACKS[name];
        this.step = 0;
        this.nextTime = this.ctx.currentTime + 0.05;
        this.timer = window.setInterval(() => this.scheduleMusic(), 30);
    }

    stopMusic(): void {
        if (this.timer !== null) {
            window.clearInterval(this.timer);
            this.timer = null;
        }
        this.musicName = null;
        this.track = null;
    }

    private scheduleMusic(): void {
        const ctx = this.ctx;
        const tr = this.track;
        if (!ctx || !tr) return;

        // Chưa được phép phát (chờ người chơi bấm) hoặc tab bị treo lâu: bỏ qua phần đã lỡ, không phát dồn
        if (ctx.state !== 'running' || this.nextTime < ctx.currentTime - 0.2) {
            this.nextTime = ctx.currentTime + 0.05;
            return;
        }

        const stepDur = 60 / tr.bpm / 4;
        const total = tr.chords.length * 8;
        while (this.nextTime < ctx.currentTime + 0.12) {
            this.playStep(tr, this.step, this.nextTime, stepDur);
            this.nextTime += stepDur;
            this.step = (this.step + 1) % total;
        }
    }

    private playStep(tr: TrackDef, step: number, t: number, stepDur: number): void {
        const chord = tr.chords[Math.floor(step / 8) % tr.chords.length];
        const si = step % 8;

        if (si % tr.bassEvery === 0) {
            const f = tr.root * Math.pow(2, chord[0] / 12);
            this.tone(t, f, stepDur * tr.bassEvery * 0.9, tr.bassType, tr.bassVol, undefined, true);
        }
        if (tr.leadEvery > 0 && si % tr.leadEvery === 0) {
            const idx = (si / tr.leadEvery) % tr.leadOrder.length;
            const semis = chord[tr.leadOrder[idx] % chord.length] + tr.leadOctave;
            const f = tr.root * Math.pow(2, semis / 12);
            this.tone(t, f, stepDur * tr.leadEvery * 0.8, tr.leadType, tr.leadVol, undefined, true);
        }
        if (tr.kick && step % 4 === 0) this.tone(t, 140, 0.12, 'sine', 0.3, 45, true);
        if (tr.snare && step % 8 === 4) {
            this.noise(t, 0.1, 0.12, 'bandpass', 1800, undefined, true);
            this.tone(t, 200, 0.08, 'triangle', 0.08, 120, true);
        }
        if (tr.hat && step % 4 === 2) this.noise(t, 0.04, 0.05, 'highpass', 7000, undefined, true);
    }

    // ---------- Phần tử tạo âm ----------

    private tone(
        t: number, freq: number, dur: number, type: OscillatorType, vol: number,
        slideTo?: number, music: boolean = false
    ): void {
        const ctx = this.ctx;
        const out = music ? this.musicGain : this.sfxGain;
        if (!ctx || !out) return;

        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, t);
        if (slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t + dur);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        osc.connect(g);
        g.connect(out);

        if (!music) {
            this.voices++;
            osc.onended = () => {
                this.voices--;
            };
        }
        osc.start(t);
        osc.stop(t + dur + 0.02);
    }

    private noise(
        t: number, dur: number, vol: number, filter: BiquadFilterType, freq: number,
        freqEnd?: number, music: boolean = false
    ): void {
        const ctx = this.ctx;
        const out = music ? this.musicGain : this.sfxGain;
        if (!ctx || !out || !this.noiseBuffer) return;

        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        src.loop = true;
        const f = ctx.createBiquadFilter();
        f.type = filter;
        f.frequency.setValueAtTime(freq, t);
        if (freqEnd !== undefined) f.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t + dur);
        const g = ctx.createGain();
        g.gain.setValueAtTime(Math.max(0.0002, vol), t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        src.connect(f);
        f.connect(g);
        g.connect(out);

        if (!music) {
            this.voices++;
            src.onended = () => {
                this.voices--;
            };
        }
        src.start(t, Math.random() * 0.5);
        src.stop(t + dur + 0.02);
    }
}

export const audio = new AudioManager();