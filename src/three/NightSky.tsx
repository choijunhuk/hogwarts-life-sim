// 실사 밤하늘 HDRI (Poly Haven CC0) — 배경 + IBL 환경광.
// drei <Environment>는 캔버스 전체를 서스펜드시키므로 직접 로드:
// 이 컴포넌트만 <Suspense fallback={null}>로 감싸면 로딩 중에도 씬은 렌더된다.
import { Suspense, useEffect } from 'react';
import { useLoader, useThree } from '@react-three/fiber';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import * as THREE from 'three';

const HDR_URL = '/textures/satara_night_2k.hdr';

function HdrInner({ bgIntensity, envIntensity }: { bgIntensity: number; envIntensity: number }) {
  const hdr = useLoader(RGBELoader, HDR_URL);
  const scene = useThree(s => s.scene);

  useEffect(() => {
    hdr.mapping = THREE.EquirectangularReflectionMapping;
    hdr.dispose = () => {}; // 공유 텍스처 — 캔버스 전환에서 살아남게 봉인
    const prev = {
      bg: scene.background, env: scene.environment,
      bgI: scene.backgroundIntensity, envI: scene.environmentIntensity,
    };
    scene.background = hdr;
    scene.environment = hdr;
    scene.backgroundIntensity = bgIntensity;
    scene.environmentIntensity = envIntensity;
    scene.backgroundBlurriness = 0.035; // 지평선의 투광등만 살짝 뭉개 "먼 마을 불빛"으로 — 별은 유지
    return () => {
      scene.background = prev.bg;
      scene.environment = prev.env;
      scene.backgroundIntensity = prev.bgI;
      scene.environmentIntensity = prev.envI;
    };
  }, [hdr, scene, bgIntensity, envIntensity]);

  return null;
}

export default function NightSky({ bgIntensity = 0.3, envIntensity = 0.25 }: {
  bgIntensity?: number; envIntensity?: number;
}) {
  return (
    <Suspense fallback={null}>
      <HdrInner bgIntensity={bgIntensity} envIntensity={envIntensity} />
    </Suspense>
  );
}
