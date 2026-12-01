/** Sống sót đủ số giây này thì thắng (nếu chưa hạ được boss cuối). */
export const WIN_TIME_SEC = 720;

/**
 * Chỉ để thử nghiệm: nhân tốc độ trôi của "đồng hồ màn chơi" (lịch quái và lịch boss trong data/waves.ts).
 * Đặt 5 để xem cả màn chơi trong khoảng 2 phút. Nhớ trả về 1 khi chơi thật. Không ảnh hưởng đồng hồ HUD và WIN_TIME_SEC.
 */
export const DEV_TIME_SCALE = 1;


/**
 * Chỉ để thử tải: nhân tốc độ sinh quái và trần số quái. Đặt 3 để có khoảng 500 đến 700 quái cùng lúc
 * (bấm G để bất tử khi thử). Nhớ trả về 1 khi chơi thật.
 */
export const DEV_STRESS = 1;