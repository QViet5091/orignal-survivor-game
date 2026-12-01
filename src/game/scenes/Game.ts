import { GameObjects, Input, Scene } from 'phaser';
import { Player } from '../entities/Player';
import type { Enemy } from '../entities/Enemy';
import { EnemySpawner } from '../systems/EnemySpawner';
import { EnemyBullets } from '../systems/EnemyBullets';
import { GemSystem } from '../systems/GemSystem';
import { DamageNumbers } from '../systems/DamageNumbers';
import { CombatSystem } from '../systems/CombatSystem';
import { WeaponSystem } from '../systems/WeaponSystem';
import { ProgressionSystem } from '../systems/ProgressionSystem';
import { UpgradeSystem } from '../systems/UpgradeSystem';
import { WIN_TIME_SEC } from '../data/run';
import { audio } from '../audio/AudioManager';
import { perf } from '../utils/perf';
import { CHARACTERS } from '../data/characters';
import type { CharacterDef, CharacterId } from '../data/characters';
import type { UpgradeOption } from '../data/upgrades';
import type { LevelUpData } from './LevelUp';
import type { GameOverData } from './GameOver';

const OPTIONS_PER_LEVEL = 3;

/** Dữ liệu truyền vào khi bắt đầu màn chơi. */
export interface GameStartData {
    characterId?: CharacterId;
}

/** Dữ liệu cho scene UI (HUD). Đối tượng này được dùng lại mỗi frame để không cấp phát bộ nhớ. */
export interface HudSnapshot {
    hp: number;
    maxHp: number;
    xpRatio: number;
    level: number;
    timeSec: number;
    kills: number;
    bossHp: number;
    bossMaxHp: number; // 0 nếu không có boss
    bossName: string;
}

export class Game extends Scene {
    hudReady = false;

    private character!: CharacterDef;
    private player!: Player;
    private spawner!: EnemySpawner;
    private bullets!: EnemyBullets;
    private gems!: GemSystem;
    private numbers!: DamageNumbers;
    private combat!: CombatSystem;
    private weapons!: WeaponSystem;
    private progression!: ProgressionSystem;
    private upgrades!: UpgradeSystem;
    private ground!: GameObjects.TileSprite;
    private keyGod!: Input.Keyboard.Key;
    private keyEsc!: Input.Keyboard.Key;
    private levelUpOpen = false;
    private ended = false;
    private elapsedMs = 0;
    private hud: HudSnapshot = {
        hp: 0, maxHp: 0, xpRatio: 0, level: 1, timeSec: 0, kills: 0, bossHp: 0, bossMaxHp: 0, bossName: '',
    };

    constructor() {
        super('Game');
    }

    create(data?: GameStartData) {
        const { width, height } = this.scale;
        this.levelUpOpen = false;
        this.ended = false;
        this.elapsedMs = 0;
        this.character = CHARACTERS[data?.characterId ?? 'mage'];

        // Nền: TileSprite đứng yên theo màn hình, ta cuộn họa tiết bên trong nó
        this.ground = this.add
            .tileSprite(0, 0, width, height, 'ground')
            .setOrigin(0)
            .setScrollFactor(0)
            .setDepth(-100);

        this.player = new Player(this, 0, 0);
        this.player.setTint(this.character.color);
        this.bullets = new EnemyBullets(this);
        this.spawner = new EnemySpawner(this, this.bullets);
        this.gems = new GemSystem(this);
        this.numbers = new DamageNumbers(this);
        this.combat = new CombatSystem(this, this.spawner, this.gems, this.numbers);
        this.combat.onBossKilled = (boss) => this.handleBossKilled(boss);
        this.weapons = new WeaponSystem(this, this.player, this.spawner, this.combat);
        this.progression = new ProgressionSystem();
        this.upgrades = new UpgradeSystem(this.player, this.weapons, this.character);
        this.upgrades.applyBaseStats();
        this.weapons.addOrUpgrade(this.character.startWeapon); // vũ khí khởi đầu của nhân vật

        // Camera đi theo nhân vật, hơi trễ một chút cho mượt
        this.cameras.main.startFollow(this.player, true, 0.12, 0.12);

        const kb = this.input.keyboard!;
        this.keyGod = kb.addKey('G');
        this.keyEsc = kb.addKey('ESC');

        // HUD chạy ở scene riêng, tự tắt khi scene Game bị dừng
        this.events.once('shutdown', () => {
            this.hudReady = false;
            this.scene.stop('UI');
        });
        this.scene.launch('UI');
        this.hudReady = true;
        audio.music('game');
    }

    update(time: number, delta: number) {
        if (Input.Keyboard.JustDown(this.keyEsc)) {
            this.scene.pause();
            this.scene.launch('Pause');
            return;
        }

        const dt = Math.min(delta, 50); // chặn bước thời gian quá lớn (ví dụ khi đổi tab)
        this.elapsedMs += dt;
        this.combat.beginFrame();
        audio.music(this.spawner.currentBoss ? 'boss' : 'game'); // nhạc đổi khi có boss

        perf.begin('logic');
        this.player.move(dt);
        perf.begin('spawner');
        this.spawner.update(dt, this.player, time);
        perf.end('spawner');
        this.bullets.update(dt, this.player, time);
        this.numbers.update(dt);
        perf.begin('weapons');
        this.weapons.update(dt, time);
        perf.end('weapons');
        if (this.ended) return; // hạ boss cuối trong lúc cập nhật vũ khí
        this.gems.update(dt, this.player, this.progression);
        this.player.updateEffects(time);
        perf.end('logic');

        // Cuộn họa tiết nền theo camera để tạo cảm giác nền vô tận
        const cam = this.cameras.main;
        this.ground.tilePositionX = cam.scrollX;
        this.ground.tilePositionY = cam.scrollY;

        // Phím debug (sẽ bỏ khi hoàn thiện)
        if (Input.Keyboard.JustDown(this.keyGod)) {
            this.player.invincible = !this.player.invincible;
        }

        if (this.player.isDead) {
            this.endRun(false);
            return;
        }
        if (this.elapsedMs >= WIN_TIME_SEC * 1000) {
            this.endRun(true);
            return;
        }

        this.tryLevelUp();
    }

    /** Dữ liệu cho HUD. Đối tượng trả về được dùng lại, đừng giữ tham chiếu lâu. */
    getHud(): HudSnapshot {
        const h = this.hud;
        h.hp = this.player.hp;
        h.maxHp = this.player.maxHp;
        h.xpRatio = this.progression.ratio;
        h.level = this.progression.level;
        h.timeSec = this.elapsedMs / 1000;
        h.kills = this.combat.kills;
        const boss = this.spawner.currentBoss;
        h.bossMaxHp = boss ? boss.maxHp : 0;
        h.bossHp = boss ? Math.max(0, boss.hp) : 0;
        h.bossName = boss ? boss.def.name : '';
        return h;
    }

    /** Văn bản debug (bấm F3 để ẩn/hiện trong HUD). */
    getDebugText(): string {
        const owned = this.weapons.owned.map((w) => `${w.def.name} Lv${w.level}`).join(', ');
        const fps = Math.round(this.game.loop.actualFps);
        const p = this.player;
        const heap = perf.heapMB();
        return (
            `FPS: ${fps}${p.invincible ? '  [BẤT TỬ]' : ''}  ${this.character.name}\n` +
            `Logic: ${perf.ms('logic').toFixed(2)} ms (quái ${perf.ms('spawner').toFixed(2)}, vũ khí ${perf.ms('weapons').toFixed(2)})` +
            `${heap !== null ? `  Heap: ${heap.toFixed(0)} MB` : ''}\n` +
            `XP: ${this.progression.xp}/${this.progression.xpToNext}\n` +
            `Quái: ${this.spawner.activeCount}  Gem: ${this.gems.activeCount}  Đạn địch: ${this.bullets.activeCount}\n` +
            `Vũ khí: ${owned}\n` +
            `Chỉ số: ${this.upgrades.passiveSummary}\n` +
            `G: bất tử  F3: ẩn/hiện  Esc: tạm dừng`
        );
    }

    /** Hạ boss: boss cuối thì thắng; boss thường thì thưởng một lần nâng cấp miễn phí và hồi một phần máu. */
    private handleBossKilled(boss: Enemy): void {
        if (boss.def.finalBoss) {
            this.endRun(true);
            return;
        }
        this.progression.pendingLevelUps++;
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + this.player.maxHp * 0.3);
    }

    /** Kết thúc lượt chơi: đóng băng màn chơi và hiện màn hình thắng/thua. */
    private endRun(won: boolean): void {
        if (this.ended) return;
        this.ended = true;

        const data: GameOverData = {
            won,
            timeSec: Math.floor(this.elapsedMs / 1000),
            kills: this.combat.kills,
            level: this.progression.level,
            characterId: this.character.id,
        };

        audio.stopMusic();
        audio.sfx(won ? 'win' : 'lose');
        this.scene.stop('UI');
        this.scene.pause();
        this.scene.launch('GameOver', data);
    }

    /** Nếu có lần lên cấp chưa xử lý: tạm dừng game và mở màn hình chọn nâng cấp. */
    private tryLevelUp(): void {
        if (this.ended || this.levelUpOpen || this.progression.pendingLevelUps <= 0) return;

        const options = this.upgrades.rollOptions(OPTIONS_PER_LEVEL);
        if (options.length === 0) {
            // Đã nâng tối đa mọi thứ: bỏ qua các lần lên cấp còn lại
            this.progression.pendingLevelUps = 0;
            return;
        }

        this.levelUpOpen = true;
        const data: LevelUpData = {
            options,
            level: this.progression.level,
            onPick: (option: UpgradeOption) => {
                this.upgrades.apply(option);
                this.progression.pendingLevelUps--;
                this.levelUpOpen = false;
            },
        };
        this.scene.pause();
        this.scene.launch('LevelUp', data);
    }
}