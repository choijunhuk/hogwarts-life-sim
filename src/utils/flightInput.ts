// ============================================================
// 비행 입력 싱글턴 — 키보드/마우스/터치가 전부 여기에 쓰고,
// PlayerBroom이 매 프레임 읽는다. (prop 드릴링 대신 모듈 공유 — 입력은 전역이 자연스러움)
// ============================================================

export interface FlightInput {
  turn: number;      // -1(우) ~ +1(좌) — 터치 조이스틱/키보드
  lift: number;      // -1(하강) ~ +1(상승)
  accel: number;     // -1(감속) ~ +1(가속)
  yawDelta: number;  // 마우스 누적 회전 (프레임마다 소비 후 0으로)
  pitchDelta: number;// 마우스 누적 피치
  pointerLocked: boolean;
}

export const flightInput: FlightInput = {
  turn: 0, lift: 0, accel: 0, yawDelta: 0, pitchDelta: 0, pointerLocked: false,
};

/** 씬 전환 시 잔여 입력 제거 (터치 떼기 전에 씬이 바뀌는 경우 등) */
export function resetFlightInput() {
  flightInput.turn = 0;
  flightInput.lift = 0;
  flightInput.accel = 0;
  flightInput.yawDelta = 0;
  flightInput.pitchDelta = 0;
  flightInput.pointerLocked = false;
}
