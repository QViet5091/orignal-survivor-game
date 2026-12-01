import type { EnemyId } from './enemies';

export interface WaveEntry {
    id: EnemyId;
    weight: number; // trọng số chọn ngẫu nhiên trong đợt
    pack?: number; // số con sinh cùng lúc thành một đàn (mặc định 1)
}

export interface Wave {
    fromSec: number; // đợt này bắt đầu từ giây thứ mấy của đồng hồ màn chơi
    rate: number; // số lần sinh mỗi giây (mỗi lần có thể là cả một đàn)
    maxAlive: number; // trần số quái cùng lúc trong đợt này
    entries: WaveEntry[];
}

/** Lịch quái theo thời gian. Đợt nào có fromSec lớn nhất mà không vượt quá thời gian hiện tại thì được dùng. */
export const WAVES: Wave[] = [
    { fromSec: 0, rate: 0.8, maxAlive: 40, entries: [
        { id: 'slime', weight: 10 },
    ] },
    { fromSec: 45, rate: 1.2, maxAlive: 60, entries: [
        { id: 'slime', weight: 10 }, { id: 'bat', weight: 3 },
    ] },
    { fromSec: 90, rate: 1.5, maxAlive: 80, entries: [
        { id: 'slime', weight: 8 }, { id: 'bat', weight: 4 }, { id: 'rat', weight: 3, pack: 6 },
    ] },
    { fromSec: 150, rate: 1.8, maxAlive: 100, entries: [
        { id: 'slime', weight: 8 }, { id: 'bat', weight: 4 }, { id: 'rat', weight: 3, pack: 8 }, { id: 'archer', weight: 2 },
    ] },
    { fromSec: 210, rate: 2.0, maxAlive: 130, entries: [
        { id: 'slime', weight: 6 }, { id: 'bat', weight: 4 }, { id: 'rat', weight: 3, pack: 8 },
        { id: 'archer', weight: 3 }, { id: 'brute', weight: 2 },
    ] },
    { fromSec: 300, rate: 2.4, maxAlive: 160, entries: [
        { id: 'slime', weight: 5 }, { id: 'bat', weight: 4 }, { id: 'rat', weight: 3, pack: 10 },
        { id: 'archer', weight: 3 }, { id: 'brute', weight: 3 },
    ] },
    { fromSec: 390, rate: 2.8, maxAlive: 190, entries: [
        { id: 'slime', weight: 4 }, { id: 'bat', weight: 4 }, { id: 'rat', weight: 3, pack: 10 },
        { id: 'archer', weight: 4 }, { id: 'brute', weight: 4 },
    ] },
    { fromSec: 480, rate: 3.2, maxAlive: 220, entries: [
        { id: 'bat', weight: 4 }, { id: 'rat', weight: 3, pack: 12 },
        { id: 'archer', weight: 4 }, { id: 'brute', weight: 5 },
    ] },
    { fromSec: 570, rate: 3.5, maxAlive: 240, entries: [
        { id: 'bat', weight: 4 }, { id: 'rat', weight: 3, pack: 12 },
        { id: 'archer', weight: 5 }, { id: 'brute', weight: 5 },
    ] },
];

export interface BossEvent {
    atSec: number; // xuất hiện vào giây này của đồng hồ màn chơi
    id: EnemyId;
}

export const BOSSES: BossEvent[] = [
    { atSec: 300, id: 'warlord' }, // boss thường: hạ được thưởng một lần nâng cấp miễn phí
    { atSec: 600, id: 'overlord' }, // boss cuối: hạ được là thắng
];

/** Quái thường mạnh lên theo thời gian (boss không bị ảnh hưởng). Giá trị là mức tăng mỗi phút. */
export const SCALING = {
    hpPerMin: 0.18,
    damagePerMin: 0.06,
};

export const SPAWN_SETTINGS = {
    ringMargin: 80, // sinh quái cách mép màn hình bấy nhiêu pixel
    separation: 0.4, // độ mạnh đẩy các quái ra khỏi nhau (0 đến 1)
    relocateDist: 1300, // quái (không phải boss) xa người chơi hơn mức này sẽ được dời về vòng sinh quái
};

export function waveAt(sec: number): Wave {
    let result = WAVES[0];
    for (let i = 0; i < WAVES.length; i++) {
        if (WAVES[i].fromSec <= sec) result = WAVES[i];
    }
    return result;
}