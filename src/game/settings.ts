/** Cài đặt người chơi. Hiện chỉ giữ trong bộ nhớ; Giai đoạn 10 sẽ lưu vào localStorage. */
export const settings = {
    volume: 0.7, // 0 đến 1
};

export function setVolume(v: number): void {
    settings.volume = Math.min(1, Math.max(0, Math.round(v * 100) / 100));
}