export type EnemyId = 'slime' | 'bat' | 'rat' | 'brute' | 'archer' | 'warlord' | 'overlord';
export type EnemyBehavior = 'chase' | 'ranged' | 'charger' | 'ring';

/** Quái bắn xa: giữ khoảng cách và bắn về phía người chơi. */
export interface RangedParams {
    keepDistance: number; // cố giữ khoảng cách này (px)
    range: number; // chỉ bắn khi người chơi trong tầm này (px)
    cooldown: number; // giây giữa hai lần bắn
    bulletSpeed: number; // px/s
    bulletDamage: number;
    count: number; // số viên mỗi lần bắn
    spread: number; // góc lệch giữa các viên (radian)
}

/** Quái lao tới: đuổi bình thường, thỉnh thoảng đứng yên báo hiệu (đỏ) rồi lao thẳng. */
export interface ChargeParams {
    cooldown: number; // giây đuổi bình thường giữa hai lần lao
    windup: number; // giây đứng yên báo hiệu
    duration: number; // giây lao
    speedMult: number; // tốc độ lao = speed nhân hệ số này
    recover: number; // giây đứng thở sau khi lao
}

/** Boss bắn vòng đạn tỏa ra mọi hướng. Dưới 50% máu thì bắn dày và nhanh hơn. */
export interface RingParams {
    cooldown: number;
    count: number;
    bulletSpeed: number;
    bulletDamage: number;
}

export interface EnemyDef {
    id: EnemyId;
    name: string;
    behavior: EnemyBehavior;
    maxHp: number;
    speed: number; // pixel mỗi giây
    damage: number; // sát thương khi chạm người chơi
    xp: number; // XP rơi ra
    radius: number; // bán kính va chạm và bán kính hình tạm
    color: number; // màu hình tạm
    boss?: boolean;
    finalBoss?: boolean; // hạ quái này là thắng
    ranged?: RangedParams;
    charge?: ChargeParams;
    ring?: RingParams;
}

export const ENEMIES: Record<EnemyId, EnemyDef> = {
    slime: {
        id: 'slime', name: 'Slime', behavior: 'chase',
        maxHp: 20, speed: 70, damage: 8, xp: 1, radius: 12, color: 0x66bb6a,
    },
    bat: {
        id: 'bat', name: 'Dơi', behavior: 'chase', // nhanh, yếu
        maxHp: 10, speed: 130, damage: 5, xp: 1, radius: 9, color: 0xab47bc,
    },
    rat: {
        id: 'rat', name: 'Chuột', behavior: 'chase', // xuất hiện theo đàn (xem pack trong data/waves.ts)
        maxHp: 6, speed: 95, damage: 4, xp: 1, radius: 8, color: 0xa1887f,
    },
    brute: {
        id: 'brute', name: 'Quái trâu', behavior: 'chase', // chậm, trâu
        maxHp: 80, speed: 45, damage: 15, xp: 5, radius: 20, color: 0xef5350,
    },
    archer: {
        id: 'archer', name: 'Cung thủ', behavior: 'ranged', // bắn xa
        maxHp: 24, speed: 60, damage: 6, xp: 3, radius: 11, color: 0x42a5f5,
        ranged: { keepDistance: 260, range: 520, cooldown: 2.4, bulletSpeed: 210, bulletDamage: 9, count: 1, spread: 0.25 },
    },
    warlord: {
        id: 'warlord', name: 'Quái Vương', behavior: 'charger', boss: true,
        maxHp: 1500, speed: 55, damage: 22, xp: 20, radius: 34, color: 0xff7043,
        charge: { cooldown: 3.5, windup: 0.9, duration: 0.6, speedMult: 7, recover: 0.7 },
    },
    overlord: {
        id: 'overlord', name: 'Chúa Tể Bóng Tối', behavior: 'ring', boss: true, finalBoss: true,
        maxHp: 5000, speed: 40, damage: 30, xp: 0, radius: 46, color: 0x7e57c2,
        ring: { cooldown: 3.0, count: 16, bulletSpeed: 170, bulletDamage: 12 },
    },
};


/** Bán kính lớn nhất của mọi loại quái, dùng để tính phạm vi truy vấn lưới không gian. */
export const MAX_ENEMY_RADIUS = Math.max(...Object.values(ENEMIES).map((e) => e.radius));