import { GameObjects, Scene } from 'phaser';
import type { Input } from 'phaser';
import { createButton } from '../ui/button';
import { settings, setVolume } from '../settings';

export interface SettingsData {
    caller: string; // tên scene đã mở cài đặt, sẽ được tiếp tục khi đóng
}

const BAR_W = 360;

/** Bảng cài đặt, chạy chồng lên scene gọi nó (scene đó đang tạm dừng). */
export class Settings extends Scene {
    private caller = 'MainMenu';
    private fill!: GameObjects.Rectangle;
    private knob!: GameObjects.Arc;
    private label!: GameObjects.Text;
    private barX = 0;
    private escHandler: (() => void) | null = null;

    constructor() {
        super('Settings');
    }

    create(data: SettingsData) {
        this.caller = data.caller;
        const { width, height } = this.scale;
        const cx = width / 2;

        this.add.rectangle(0, 0, width, height, 0x000000, 0.7).setOrigin(0);
        this.add.rectangle(cx, height / 2, 600, 380, 0x1e1e3a).setStrokeStyle(3, 0x6c6cc4);
        this.add
            .text(cx, height / 2 - 140, 'CÀI ĐẶT', {
                fontFamily: 'Arial', fontSize: '40px', fontStyle: 'bold', color: '#ffd54f',
            })
            .setOrigin(0.5);

        this.label = this.add
            .text(cx, height / 2 - 70, '', { fontFamily: 'Arial', fontSize: '24px', color: '#ffffff' })
            .setOrigin(0.5);

        // Thanh âm lượng: bấm hoặc kéo trên thanh, hoặc dùng nút - và +
        const barY = height / 2 - 10;
        this.barX = cx - BAR_W / 2;
        this.add.rectangle(this.barX, barY, BAR_W, 10, 0x444466).setOrigin(0, 0.5);
        this.fill = this.add.rectangle(this.barX, barY, 0, 10, 0x4dd0e1).setOrigin(0, 0.5);
        this.knob = this.add.circle(this.barX, barY, 14, 0xffffff);

        const hit = this.add.rectangle(cx, barY, BAR_W + 28, 44, 0x000000, 0);
        hit.setInteractive({ useHandCursor: true });
        hit.on('pointerdown', (p: Input.Pointer) => this.setFromPointer(p));
        hit.on('pointermove', (p: Input.Pointer) => {
            if (p.isDown) this.setFromPointer(p);
        });

        createButton(this, cx - BAR_W / 2 - 50, barY, '-', () => this.change(-0.1), 56, 56);
        createButton(this, cx + BAR_W / 2 + 50, barY, '+', () => this.change(0.1), 56, 56);

        this.add
            .text(cx, height / 2 + 55, 'Âm thanh sẽ có từ Giai đoạn 8; thiết lập này đã sẵn sàng.', {
                fontFamily: 'Arial', fontSize: '16px', color: '#90a4ae',
            })
            .setOrigin(0.5);

        createButton(this, cx, height / 2 + 125, 'ĐÓNG', () => this.close());

        this.escHandler = () => this.close();
        this.input.keyboard!.on('keydown-ESC', this.escHandler);

        this.refresh();
    }

    private setFromPointer(p: Input.Pointer): void {
        setVolume((p.x - this.barX) / BAR_W);
        this.refresh();
    }

    private change(delta: number): void {
        setVolume(settings.volume + delta);
        this.refresh();
    }

    private refresh(): void {
        const v = settings.volume;
        this.sound.volume = v;
        this.fill.width = BAR_W * v;
        this.knob.x = this.barX + BAR_W * v;
        this.label.setText(`Âm lượng: ${Math.round(v * 100)}%`);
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