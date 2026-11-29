import { Scene } from 'phaser';
import type { CharacterId } from '../data/characters';
import { createButton } from '../ui/button';
import { formatTime } from '../utils/format';

export interface GameOverData {
    won: boolean;
    timeSec: number;
    kills: number;
    level: number;
    characterId: CharacterId;
}

/** Màn hình kết thúc lượt chơi (thắng hoặc thua), chạy chồng lên scene Game đang tạm dừng. */
export class GameOver extends Scene {
    constructor() {
        super('GameOver');
    }

    create(data: GameOverData) {
        const { width, height } = this.scale;
        const cx = width / 2;

        this.add.rectangle(0, 0, width, height, 0x000000, 0.7).setOrigin(0);
        this.add
            .text(cx, 180, data.won ? 'CHIẾN THẮNG!' : 'BẠN ĐÃ GỤC NGÃ', {
                fontFamily: 'Arial', fontSize: '60px', fontStyle: 'bold',
                color: data.won ? '#81c784' : '#ef5350', stroke: '#000000', strokeThickness: 6,
            })
            .setOrigin(0.5);

        const lines = [
            `Thời gian sống sót: ${formatTime(data.timeSec)}`,
            `Quái đã hạ: ${data.kills}`,
            `Cấp độ đạt được: ${data.level}`,
        ];
        this.add
            .text(cx, 330, lines.join('\n'), {
                fontFamily: 'Arial', fontSize: '28px', color: '#ffffff', align: 'center', lineSpacing: 12,
            })
            .setOrigin(0.5);

        createButton(this, cx, 500, 'CHƠI LẠI', () => {
            this.scene.stop('Game');
            this.scene.start('Game', { characterId: data.characterId }); // cùng nhân vật; đồng thời tắt scene GameOver này
        });
        createButton(this, cx, 580, 'VỀ MENU', () => {
            this.scene.stop('Game');
            this.scene.start('MainMenu');
        });
    }
}