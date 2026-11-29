import { Scene } from 'phaser';
import { createButton } from '../ui/button';
import { audio } from '../audio/AudioManager';

export class MainMenu extends Scene {
    constructor() {
        super('MainMenu');
    }

    create() {
        const { width, height } = this.scale;
        audio.music('menu');

        this.add.tileSprite(0, 0, width, height, 'ground').setOrigin(0);
        this.add.rectangle(0, 0, width, height, 0x000000, 0.45).setOrigin(0);

        this.add
            .text(width / 2, 190, 'SURVIVORS', {
                fontFamily: 'Arial', fontSize: '84px', fontStyle: 'bold',
                color: '#ffd54f', stroke: '#000000', strokeThickness: 8,
            })
            .setOrigin(0.5);
        this.add
            .text(width / 2, 262, 'Sống sót qua các đợt quái vật', {
                fontFamily: 'Arial', fontSize: '24px', color: '#cfd8dc',
            })
            .setOrigin(0.5);

        createButton(this, width / 2, 390, 'CHƠI', () => this.scene.start('CharacterSelect'));
        createButton(this, width / 2, 470, 'CÀI ĐẶT', () => {
            this.scene.pause();
            this.scene.launch('Settings', { caller: 'MainMenu' });
        });

        this.add
            .text(
                width / 2,
                height - 80,
                'Di chuyển: WASD hoặc phím mũi tên  •  Tạm dừng: Esc\nVũ khí tự động tấn công. Nhặt viên xanh để lên cấp.',
                { fontFamily: 'Arial', fontSize: '18px', color: '#b0bec5', align: 'center' }
            )
            .setOrigin(0.5);
    }
}