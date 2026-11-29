import { Scene } from 'phaser';
import { CHARACTERS, CHARACTER_IDS, describeCharacter } from '../data/characters';
import type { CharacterId } from '../data/characters';
import { WEAPONS } from '../data/weapons';
import { createButton } from '../ui/button';

const KEY_NAMES = ['ONE', 'TWO', 'THREE'];

/** Màn hình chọn nhân vật khởi đầu, hiện sau khi bấm CHƠI ở menu. */
export class CharacterSelect extends Scene {
    private keyHandlers: { event: string; fn: () => void }[] = [];
    private chosen = false;

    constructor() {
        super('CharacterSelect');
    }

    create() {
        this.keyHandlers = [];
        this.chosen = false;
        const { width, height } = this.scale;

        this.add.tileSprite(0, 0, width, height, 'ground').setOrigin(0);
        this.add.rectangle(0, 0, width, height, 0x000000, 0.6).setOrigin(0);
        this.add
            .text(width / 2, 90, 'CHỌN NHÂN VẬT', {
                fontFamily: 'Arial', fontSize: '48px', fontStyle: 'bold', color: '#ffd54f',
            })
            .setOrigin(0.5);
        this.add
            .text(width / 2, 140, 'Bấm chuột vào thẻ hoặc phím 1, 2, 3', {
                fontFamily: 'Arial', fontSize: '20px', color: '#cfd8dc',
            })
            .setOrigin(0.5);

        const n = CHARACTER_IDS.length;
        const cardW = 290;
        const cardH = 410;
        const gap = 28;
        const startX = (width - (n * cardW + (n - 1) * gap)) / 2 + cardW / 2;
        const cy = height / 2 + 20;

        CHARACTER_IDS.forEach((id, i) => this.makeCard(id, i, startX + i * (cardW + gap), cy, cardW, cardH));

        const kb = this.input.keyboard!;
        CHARACTER_IDS.forEach((id, i) => {
            const event = `keydown-${KEY_NAMES[i]}`;
            const fn = () => this.choose(id);
            kb.on(event, fn);
            this.keyHandlers.push({ event, fn });
        });

        createButton(this, width / 2, height - 50, 'QUAY LẠI', () => {
            this.clearKeys();
            this.scene.start('MainMenu');
        }, 220, 48);
    }

    private makeCard(id: CharacterId, index: number, x: number, y: number, w: number, h: number): void {
        const def = CHARACTERS[id];
        const accentCss = '#' + def.color.toString(16).padStart(6, '0');
        const top = y - h / 2;

        const bg = this.add.rectangle(x, y, w, h, 0x1e1e3a, 1).setStrokeStyle(3, def.color);
        this.add.circle(x, top + 62, 30, def.color).setStrokeStyle(3, 0xffffff);
        this.add
            .text(x, top + 116, def.name, { fontFamily: 'Arial', fontSize: '30px', fontStyle: 'bold', color: accentCss })
            .setOrigin(0.5);
        this.add
            .text(x, top + 150, def.desc, {
                fontFamily: 'Arial', fontSize: '16px', color: '#cfd8dc', align: 'center', wordWrap: { width: w - 40 },
            })
            .setOrigin(0.5, 0);
        this.add
            .text(x, top + 235, describeCharacter(def).join('\n'), {
                fontFamily: 'Arial', fontSize: '18px', color: '#ffffff', align: 'center', lineSpacing: 6,
            })
            .setOrigin(0.5, 0);
        this.add
            .text(x, top + h - 62, `Vũ khí: ${WEAPONS[def.startWeapon].name}`, {
                fontFamily: 'Arial', fontSize: '18px', fontStyle: 'bold', color: '#ffd54f',
            })
            .setOrigin(0.5);
        this.add
            .text(x, top + h - 28, `[ ${index + 1} ]`, { fontFamily: 'Arial', fontSize: '18px', color: '#78909c' })
            .setOrigin(0.5);

        bg.setInteractive({ useHandCursor: true });
        bg.on('pointerover', () => bg.setFillStyle(0x2a2a52));
        bg.on('pointerout', () => bg.setFillStyle(0x1e1e3a));
        bg.on('pointerdown', () => this.choose(id));
    }

    private clearKeys(): void {
        const kb = this.input.keyboard!;
        for (const h of this.keyHandlers) kb.off(h.event, h.fn);
        this.keyHandlers = [];
    }

    private choose(id: CharacterId): void {
        if (this.chosen) return;
        this.chosen = true;
        this.clearKeys();
        this.scene.start('Game', { characterId: id });
    }
}