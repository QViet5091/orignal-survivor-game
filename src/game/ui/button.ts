import type { GameObjects, Scene } from 'phaser';
import { audio } from '../audio/AudioManager';

/** Nút bấm đơn giản: hình chữ nhật có chữ, đổi màu khi rê chuột, có tiếng click. Trả về hình nền để tùy chỉnh thêm nếu cần. */
export function createButton(
    scene: Scene,
    x: number,
    y: number,
    label: string,
    onClick: () => void,
    width: number = 280,
    height: number = 56
): GameObjects.Rectangle {
    const bg = scene.add.rectangle(x, y, width, height, 0x2a2a52).setStrokeStyle(2, 0x6c6cc4);
    scene.add
        .text(x, y, label, { fontFamily: 'Arial', fontSize: '24px', fontStyle: 'bold', color: '#ffffff' })
        .setOrigin(0.5);
    bg.setInteractive({ useHandCursor: true });
    bg.on('pointerover', () => bg.setFillStyle(0x3d3d7a));
    bg.on('pointerout', () => bg.setFillStyle(0x2a2a52));
    bg.on('pointerdown', () => {
        audio.sfx('click');
        onClick();
    });
    return bg;
}