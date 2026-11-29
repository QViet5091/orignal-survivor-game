import { Scene } from 'phaser';
import { audio } from '../audio/AudioManager';

/** Màn "Bấm để bắt đầu": trình duyệt chỉ cho phát âm thanh sau lần tương tác đầu tiên của người chơi. */
export class Start extends Scene {
    private started = false;

    constructor() {
        super('Start');
    }

    create() {
        this.started = false;
        const { width, height } = this.scale;

        this.add.tileSprite(0, 0, width, height, 'ground').setOrigin(0);
        this.add.rectangle(0, 0, width, height, 0x000000, 0.5).setOrigin(0);
        this.add
            .text(width / 2, height / 2 - 60, 'SURVIVORS', {
                fontFamily: 'Arial', fontSize: '84px', fontStyle: 'bold',
                color: '#ffd54f', stroke: '#000000', strokeThickness: 8,
            })
            .setOrigin(0.5);
        const prompt = this.add
            .text(width / 2, height / 2 + 60, 'BẤM ĐỂ BẮT ĐẦU', {
                fontFamily: 'Arial', fontSize: '32px', fontStyle: 'bold', color: '#ffffff',
            })
            .setOrigin(0.5);
        this.tweens.add({ targets: prompt, alpha: 0.25, duration: 700, yoyo: true, repeat: -1 });

        const go = () => {
            if (this.started) return;
            this.started = true;
            audio.unlock();
            audio.sfx('select');
            this.scene.start('MainMenu');
        };
        this.input.once('pointerdown', go);
        this.input.keyboard!.once('keydown', go);
    }
}