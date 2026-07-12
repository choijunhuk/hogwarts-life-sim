// 타이핑 효과 텍스트 — 클릭/키로 스킵 가능. 이벤트·엔딩 씬 공용.
import { useEffect, useRef, useState } from 'react';

interface Props {
  text: string;
  speed?: number;           // ms/글자
  onDone?: () => void;
}

export default function TypeText({ text, speed = 22, onDone }: Props) {
  const [shown, setShown] = useState(0);
  const doneRef = useRef(false);

  // 텍스트가 바뀌면 처음부터 다시 타이핑
  useEffect(() => {
    setShown(0);
    doneRef.current = false;
  }, [text]);

  useEffect(() => {
    if (shown >= text.length) {
      if (!doneRef.current) { doneRef.current = true; onDone?.(); }
      return;
    }
    const t = setTimeout(() => setShown(s => s + 1), speed);
    return () => clearTimeout(t);
  }, [shown, text, speed, onDone]);

  const skip = () => setShown(text.length);

  return (
    // 클릭으로 스킵 — 타이핑 연출은 두 번째 볼 땐 애물단지가 되므로 반드시 탈출구를 둠
    <span onClick={skip} style={{ cursor: shown < text.length ? 'pointer' : 'default', whiteSpace: 'pre-wrap' }}>
      {text.slice(0, shown)}
      {shown < text.length && <span style={{ opacity: 0.5 }}>▌</span>}
    </span>
  );
}
