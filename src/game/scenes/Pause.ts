import { Scene } from 'phaser';
import { createButton } from '../ui/button';
import { audio } from '../audio/AudioManager';

/** Màn hình tạm dừng, chạy chồng lên scene Game đang tạm dừng. */
export class Pause extends Scene {
    private escHandler: (() => void) | null = null;

    constructor() {
        super('Pause');
    }

    create() {
        const { width, height } = this.scale;
        const cx = width / 2;

        audio.duck(true); // hạ nhỏ nhạc khi tạm dừng

        this.add.rectangle(0, 0, width, height, 0x000000, 0.65).setOrigin(0);
        this.add
            .text(cx, 220, 'TẠM DỪNG', {
                fontFamily: 'Arial', fontSize: '56px', fontStyle: 'bold', color: '#ffd54f',
            })
            .setOrigin(0.5);

        createButton(this, cx, 340, 'TIẾP TỤC', () => this.resumeGame());
        createButton(this, cx, 420, 'CÀI ĐẶT', () => {
            this.scene.pause();
            this.scene.launch('Settings', { caller: 'Pause' });
        });
        createButton(this, cx, 500, 'THOÁT VỀ MENU', () => this.quit());

        this.add
            .text(cx, 600, 'Bấm Esc để tiếp tục', { fontFamily: 'Arial', fontSize: '18px', color: '#90a4ae' })
            .setOrigin(0.5);

        this.escHandler = () => this.resumeGame();
        this.input.keyboard!.on('keydown-ESC', this.escHandler);
    }

    private clearKeys(): void {
        if (this.escHandler) {
            this.input.keyboard!.off('keydown-ESC', this.escHandler);
            this.escHandler = null;
        }
    }

    private resumeGame(): void {
        this.clearKeys();
        audio.duck(false);
        this.scene.resume('Game');
        this.scene.stop();
    }

    private quit(): void {
        this.clearKeys();
        audio.duck(false);
        this.scene.stop('Game'); // Game tự tắt scene UI khi bị dừng
        this.scene.start('MainMenu'); // đồng thời tắt scene Pause này
    }
}