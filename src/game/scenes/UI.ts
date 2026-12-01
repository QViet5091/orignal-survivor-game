import { GameObjects, Input, Scene } from 'phaser';
import type { Types } from 'phaser';
import type { Game } from './Game';
import { formatTime } from '../utils/format';

const HP_BAR_W = 240;
const HP_BAR_H = 20;
const BOSS_BAR_W = 420;
const BOSS_BAR_H = 16;
const TEXT_INTERVAL_MS = 100; // chữ HUD chỉ cập nhật 10 lần mỗi giây
const DEBUG_INTERVAL_MS = 250; // chữ debug cập nhật 4 lần mỗi giây

function style(size: number): Types.GameObjects.Text.TextStyle {
    return {
        fontFamily: 'Arial', fontSize: `${size}px`, fontStyle: 'bold',
        color: '#ffffff', stroke: '#000000', strokeThickness: 4,
    };
}

/**
 * HUD: chạy song song với scene Game, chỉ đọc dữ liệu từ Game mỗi frame.
 * Thanh (hình chữ nhật) vẽ lại mỗi frame vì rẻ. Chữ thì giới hạn tần suất, vì mỗi lần đổi nội dung
 * Phaser phải vẽ lại chữ lên canvas rồi tải texture lên GPU, khá tốn.
 */
export class UI extends Scene {
    private gameScene!: Game;
    private hpFill!: GameObjects.Rectangle;
    private hpText!: GameObjects.Text;
    private xpFill!: GameObjects.Rectangle;
    private levelText!: GameObjects.Text;
    private timerText!: GameObjects.Text;
    private killsText!: GameObjects.Text;
    private debugText!: GameObjects.Text;
    private bossParts: GameObjects.GameObject[] = [];
    private bossFill!: GameObjects.Rectangle;
    private bossName!: GameObjects.Text;
    private keyF3!: Input.Keyboard.Key;
    private showDebug = true;
    private textTimer = 0;
    private debugTimer = 0;

    constructor() {
        super('UI');
    }

    create() {
        const { width } = this.scale;
        this.gameScene = this.scene.get('Game') as Game;
        this.showDebug = true;
        this.textTimer = TEXT_INTERVAL_MS; // cập nhật chữ ngay frame đầu
        this.debugTimer = DEBUG_INTERVAL_MS;

        // Thanh XP và cấp độ
        this.add.rectangle(0, 0, width, 14, 0x000000, 0.55).setOrigin(0);
        this.xpFill = this.add.rectangle(0, 0, 0, 14, 0x4dd0e1).setOrigin(0);
        this.levelText = this.add.text(width / 2, 18, 'Lv 1', style(20)).setOrigin(0.5, 0);

        // Thanh máu
        this.add
            .rectangle(12, 24, HP_BAR_W, HP_BAR_H, 0x000000, 0.55)
            .setOrigin(0)
            .setStrokeStyle(2, 0xffffff, 0.6);
        this.hpFill = this.add.rectangle(12, 24, HP_BAR_W, HP_BAR_H, 0x66bb6a).setOrigin(0);
        this.hpText = this.add
            .text(12 + HP_BAR_W / 2, 24 + HP_BAR_H / 2, '', style(14))
            .setOrigin(0.5);

        // Đồng hồ và số quái đã hạ
        this.timerText = this.add.text(width - 12, 22, '00:00', style(28)).setOrigin(1, 0);
        this.killsText = this.add.text(width - 12, 58, 'Hạ gục: 0', style(18)).setOrigin(1, 0);

        // Thanh máu boss (chỉ hiện khi có boss)
        const bx = width / 2 - BOSS_BAR_W / 2;
        const bossBg = this.add
            .rectangle(bx, 72, BOSS_BAR_W, BOSS_BAR_H, 0x000000, 0.6)
            .setOrigin(0)
            .setStrokeStyle(2, 0xff5252, 0.9);
        this.bossFill = this.add.rectangle(bx, 72, BOSS_BAR_W, BOSS_BAR_H, 0xe53935).setOrigin(0);
        this.bossName = this.add.text(width / 2, 68, '', style(16)).setOrigin(0.5, 1);
        this.bossParts = [bossBg, this.bossFill, this.bossName];
        this.setBossVisible(false);

        // Thông tin debug (bấm F3 để ẩn/hiện)
        this.debugText = this.add.text(12, 56, '', {
            fontFamily: 'Consolas, monospace', fontSize: '16px', color: '#9be15d',
        });
        this.keyF3 = this.input.keyboard!.addKey('F3');
    }

    update(_time: number, delta: number) {
        const g = this.gameScene;
        if (!g.hudReady) return;
        const h = g.getHud();
        const { width } = this.scale;

        // Các thanh: vẽ mỗi frame
        this.xpFill.width = width * h.xpRatio;
        const ratio = h.maxHp > 0 ? Math.max(0, h.hp / h.maxHp) : 0;
        this.hpFill.width = HP_BAR_W * ratio;
        this.hpFill.setFillStyle(ratio > 0.5 ? 0x66bb6a : ratio > 0.25 ? 0xffca28 : 0xef5350);

        const hasBoss = h.bossMaxHp > 0;
        this.setBossVisible(hasBoss);
        if (hasBoss) this.bossFill.width = BOSS_BAR_W * Math.max(0, h.bossHp / h.bossMaxHp);

        // Chữ: giới hạn tần suất
        this.textTimer += delta;
        if (this.textTimer >= TEXT_INTERVAL_MS) {
            this.textTimer = 0;
            this.levelText.setText(`Lv ${h.level}`);
            this.hpText.setText(`${Math.ceil(h.hp)} / ${h.maxHp}`);
            this.timerText.setText(formatTime(h.timeSec));
            this.killsText.setText(`Hạ gục: ${h.kills}`);
            if (hasBoss) this.bossName.setText(h.bossName);
        }

        if (Input.Keyboard.JustDown(this.keyF3)) {
            this.showDebug = !this.showDebug;
            this.debugText.setVisible(this.showDebug);
            this.debugTimer = DEBUG_INTERVAL_MS;
        }
        if (this.showDebug) {
            this.debugTimer += delta;
            if (this.debugTimer >= DEBUG_INTERVAL_MS) {
                this.debugTimer = 0;
                this.debugText.setText(g.getDebugText());
            }
        }
    }

    private setBossVisible(visible: boolean): void {
        for (const o of this.bossParts) (o as GameObjects.GameObject & { setVisible(v: boolean): unknown }).setVisible(visible);
    }
}