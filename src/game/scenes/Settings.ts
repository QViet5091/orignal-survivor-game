import { GameObjects, Scene } from 'phaser';
import type { Input } from 'phaser';
import { createButton } from '../ui/button';
import { settings, setVolume, setMusicVolume, setSfxVolume } from '../settings';
import { audio } from '../audio/AudioManager';

export interface SettingsData {
    caller: string; // tên scene đã mở cài đặt, sẽ được tiếp tục khi đóng
}

const BAR_W = 360;

interface Slider {
    name: string;
    barX: number;
    get: () => number;
    set: (v: number) => void;
    fill: GameObjects.Rectangle;
    knob: GameObjects.Arc;
    label: GameObjects.Text;
}

/** Bảng cài đặt, chạy chồng lên scene gọi nó (scene đó đang tạm dừng). */
export class Settings extends Scene {
    private caller = 'MainMenu';
    private sliders: Slider[] = [];
    private escHandler: (() => void) | null = null;

    constructor() {
        super('Settings');
    }

    create(data: SettingsData) {
        this.caller = data.caller;
        this.sliders = [];
        const { width, height } = this.scale;
        const cx = width / 2;
        const cy = height / 2;

        this.add.rectangle(0, 0, width, height, 0x000000, 0.7).setOrigin(0);
        this.add.rectangle(cx, cy, 640, 540, 0x1e1e3a).setStrokeStyle(3, 0x6c6cc4);
        this.add
            .text(cx, cy - 215, 'CÀI ĐẶT', {
                fontFamily: 'Arial', fontSize: '40px', fontStyle: 'bold', color: '#ffd54f',
            })
            .setOrigin(0.5);

        this.addSlider(cx, cy - 110, 'Âm lượng chung', () => settings.volume, setVolume);
        this.addSlider(cx, cy - 10, 'Nhạc nền', () => settings.music, setMusicVolume);
        this.addSlider(cx, cy + 90, 'Hiệu ứng', () => settings.sfx, setSfxVolume);

        createButton(this, cx, cy + 205, 'ĐÓNG', () => this.close());

        this.escHandler = () => this.close();
        this.input.keyboard!.on('keydown-ESC', this.escHandler);

        this.refreshAll();
    }

    private addSlider(cx: number, barY: number, name: string, get: () => number, set: (v: number) => void): void {
        const barX = cx - BAR_W / 2;
        const label = this.add
            .text(cx, barY - 36, '', { fontFamily: 'Arial', fontSize: '22px', color: '#ffffff' })
            .setOrigin(0.5);
        this.add.rectangle(barX, barY, BAR_W, 10, 0x444466).setOrigin(0, 0.5);
        const fill = this.add.rectangle(barX, barY, 0, 10, 0x4dd0e1).setOrigin(0, 0.5);
        const knob = this.add.circle(barX, barY, 14, 0xffffff);
        const slider: Slider = { name, barX, get, set, fill, knob, label };
        this.sliders.push(slider);

        // Bấm hoặc kéo trên thanh; vùng bấm rộng hơn thanh để dễ trúng
        const hit = this.add.rectangle(cx, barY, BAR_W + 28, 44, 0x000000, 0);
        hit.setInteractive({ useHandCursor: true });
        hit.on('pointerdown', (p: Input.Pointer) => this.setFromPointer(slider, p));
        hit.on('pointermove', (p: Input.Pointer) => {
            if (p.isDown) this.setFromPointer(slider, p);
        });
        hit.on('pointerup', () => audio.sfx('select')); // nghe thử khi thả chuột

        createButton(this, cx - BAR_W / 2 - 50, barY, '-', () => this.change(slider, -0.1), 56, 56);
        createButton(this, cx + BAR_W / 2 + 50, barY, '+', () => this.change(slider, 0.1), 56, 56);
    }

    private setFromPointer(s: Slider, p: Input.Pointer): void {
        s.set((p.x - s.barX) / BAR_W);
        this.refreshAll();
    }

    private change(s: Slider, delta: number): void {
        s.set(s.get() + delta);
        this.refreshAll();
    }

    private refreshAll(): void {
        this.sound.volume = settings.volume; // âm lượng chung cho mọi âm thanh của Phaser
        audio.refreshVolumes();
        for (const s of this.sliders) {
            const v = s.get();
            s.fill.width = BAR_W * v;
            s.knob.x = s.barX + BAR_W * v;
            s.label.setText(`${s.name}: ${Math.round(v * 100)}%`);
        }
    }

    private close(): void {
        if (this.escHandler) {
            this.input.keyboard!.off('keydown-ESC', this.escHandler);
            this.escHandler = null;
        }
        this.scene.resume(this.caller);
        this.scene.stop();
    }
}