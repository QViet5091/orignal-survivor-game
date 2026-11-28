import { GameObjects, Input, Scene } from 'phaser';
import { Player } from '../entities/Player';
import { EnemySpawner } from '../systems/EnemySpawner';
import { GemSystem } from '../systems/GemSystem';
import { DamageNumbers } from '../systems/DamageNumbers';
import { CombatSystem } from '../systems/CombatSystem';
import { WeaponSystem } from '../systems/WeaponSystem';
import { ProgressionSystem } from '../systems/ProgressionSystem';
import { UpgradeSystem } from '../systems/UpgradeSystem';
import { WIN_TIME_SEC } from '../data/run';
import type { UpgradeOption } from '../data/upgrades';
import type { LevelUpData } from './LevelUp';
import type { GameOverData } from './GameOver';

const OPTIONS_PER_LEVEL = 3;

/** Dữ liệu cho scene UI (HUD). Đối tượng này được dùng lại mỗi frame để không cấp phát bộ nhớ. */
export interface HudSnapshot {
    hp: number;
    maxHp: number;
    xpRatio: number;
    level: number;
    timeSec: number;
    kills: number;
}

export class Game extends Scene {
    hudReady = false;

    private player!: Player;
    private spawner!: EnemySpawner;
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
    private hud: HudSnapshot = { hp: 0, maxHp: 0, xpRatio: 0, level: 1, timeSec: 0, kills: 0 };

    constructor() {
        super('Game');
    }

    create() {
        const { width, height } = this.scale;
        this.levelUpOpen = false;
        this.ended = false;
        this.elapsedMs = 0;

        // Nền: TileSprite đứng yên theo màn hình, ta cuộn họa tiết bên trong nó
        this.ground = this.add
            .tileSprite(0, 0, width, height, 'ground')
            .setOrigin(0)
            .setScrollFactor(0)
            .setDepth(-100);

        this.player = new Player(this, 0, 0);
        this.spawner = new EnemySpawner(this);
        this.gems = new GemSystem(this);
        this.numbers = new DamageNumbers(this);
        this.combat = new CombatSystem(this, this.spawner, this.gems, this.numbers);
        this.weapons = new WeaponSystem(this, this.player, this.spawner, this.combat);
        this.progression = new ProgressionSystem();
        this.upgrades = new UpgradeSystem(this.player, this.weapons);
        this.weapons.addOrUpgrade('magicBolt'); // vũ khí khởi đầu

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
    }

    update(time: number, delta: number) {
        if (Input.Keyboard.JustDown(this.keyEsc)) {
            this.scene.pause();
            this.scene.launch('Pause');
            return;
        }

        const dt = Math.min(delta, 50); // chặn bước thời gian quá lớn (ví dụ khi đổi tab)
        this.elapsedMs += dt;

        this.player.move(dt);
        this.spawner.update(dt, this.player, time);
        this.numbers.update(dt);
        this.weapons.update(dt, time);
        this.gems.update(dt, this.player, this.progression);
        this.player.updateEffects(time);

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
        return h;
    }

    /** Văn bản debug (bấm F3 để ẩn/hiện trong HUD). */
    getDebugText(): string {
        const owned = this.weapons.owned.map((w) => `${w.def.name} Lv${w.level}`).join(', ');
        const fps = Math.round(this.game.loop.actualFps);
        const p = this.player;
        return (
            `FPS: ${fps}${p.invincible ? '  [BẤT TỬ]' : ''}\n` +
            `XP: ${this.progression.xp}/${this.progression.xpToNext}\n` +
            `Quái: ${this.spawner.activeCount}  Gem: ${this.gems.activeCount}\n` +
            `Vũ khí: ${owned}\n` +
            `Chỉ số: ${this.upgrades.passiveSummary}\n` +
            `G: bất tử  F3: ẩn/hiện  Esc: tạm dừng`
        );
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
        };
        this.scene.stop('UI');
        this.scene.pause();
        this.scene.launch('GameOver', data);
    }

    /** Nếu có lần lên cấp chưa xử lý: tạm dừng game và mở màn hình chọn nâng cấp. */
    private tryLevelUp(): void {
        if (this.levelUpOpen || this.progression.pendingLevelUps <= 0) return;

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