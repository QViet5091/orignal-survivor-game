import { GameObjects, Scene } from 'phaser';
import { Projectile } from '../../entities/Projectile';
import type { FireOptions } from '../../entities/Projectile';
import type { Enemy } from '../../entities/Enemy';
import { MAX_ENEMY_RADIUS } from '../../data/enemies';
import type { SpatialGrid } from '../../utils/spatialGrid';
import type { CombatSystem } from '../CombatSystem';

export class ProjectilePool {
    private group: GameObjects.Group;
    private tmp: Enemy[] = []; // mảng kết quả truy vấn lưới, dùng lại

    constructor(scene: Scene) {
        this.group = scene.add.group({ classType: Projectile, maxSize: -1 });
    }

    fire(o: FireOptions): void {
        const p = this.group.get(o.x, o.y, o.texture) as Projectile;
        p.launch(o);
    }

    update(dtMs: number, grid: SpatialGrid<Enemy>, combat: CombatSystem, now: number): void {
        const dt = dtMs / 1000;
        const tmp = this.tmp;
        const list = this.group.getChildren() as Projectile[];
        for (let i = 0; i < list.length; i++) {
            const p = list[i];
            if (!p.active) continue;

            p.life -= dt;
            if (p.life <= 0) {
                this.group.killAndHide(p);
                continue;
            }

            p.vy += p.gravity * dt;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            if (p.spin !== 0) p.angle += p.spin * dt;

            // Chỉ xét quái ở ô lân cận viên đạn
            const n = grid.query(p.x, p.y, p.radius + MAX_ENEMY_RADIUS, tmp);
            for (let j = 0; j < n; j++) {
                const e = tmp[j];
                if (!e.active) continue; // có thể đã bị hạ trong cùng frame
                const dx = e.x - p.x;
                const dy = e.y - p.y;
                const r = e.radius + p.radius;
                if (dx * dx + dy * dy >= r * r) continue;
                if (p.hits.indexOf(e) !== -1) continue;

                p.hits.push(e);
                combat.dealDamage(e, p.damage, now);
                if (p.hits.length > p.pierce) {
                    this.group.killAndHide(p);
                    break;
                }
            }
        }
    }
}