import type { GameObjects } from 'phaser';
import { Weapon } from './Weapon';
import type { WeaponContext } from './Weapon';
import type { WeaponDef } from '../../data/weapons';
import { MAX_ENEMY_RADIUS } from '../../data/enemies';
import type { Enemy } from '../../entities/Enemy';
import { audio } from '../../audio/AudioManager';

const TEXTURE_SIZE = 128; // phải khớp với texture 'aura' trong placeholderTextures.ts

/** Kiểu 3: vùng sát thương quanh người, gây sát thương định kỳ cho mọi quái bên trong (Vòng sát thương). */
export class AuraWeapon extends Weapon {
    private ring: GameObjects.Sprite;
    private tmp: Enemy[] = []; // mảng kết quả truy vấn lưới, dùng lại
    private flash = 0; // 1 ngay khi gây sát thương, mờ dần về 0

    constructor(ctx: WeaponContext, def: WeaponDef) {
        super(ctx, def);
        this.ring = ctx.scene.add.sprite(ctx.player.x, ctx.player.y, 'aura').setDepth(1);
    }

    update(dtMs: number, now: number): void {
        const { player, spawner, combat } = this.ctx;
        const s = this.stats;
        const dt = dtMs / 1000;

        this.ring.setPosition(player.x, player.y);
        this.ring.setScale((s.radius * 2) / TEXTURE_SIZE);
        this.flash = Math.max(0, this.flash - dt * 3);
        this.ring.setAlpha(0.2 + this.flash * 0.5);

        this.tick(dt);
        if (!this.ready) return;
        this.resetCooldown();
        this.flash = 1;

        let hitAny = false;
        const tmp = this.tmp;
        const n = spawner.grid.query(player.x, player.y, s.radius + MAX_ENEMY_RADIUS, tmp);
        for (let i = 0; i < n; i++) {
            const e = tmp[i];
            if (!e.active) continue;
            const dx = e.x - player.x;
            const dy = e.y - player.y;
            const r = s.radius + e.radius;
            if (dx * dx + dy * dy <= r * r) {
                combat.dealDamage(e, this.damage, now);
                hitAny = true;
            }
        }
        if (hitAny) audio.sfx('aura');
    }

    destroy(): void {
        this.ring.destroy();
    }
}