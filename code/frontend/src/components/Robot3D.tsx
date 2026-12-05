// The 3D mascot, built from the owner's own files (self-hosted under /robot, never a CDN: catalogue row 678).
// It loads only when it is about to be seen, keeps a still image until the model is ready, and does not load at all
// on a weak device, a data saver, or when the visitor asked for reduced motion: those visitors get the still, which
// is the same mascot, just not moving. three.js is imported inside the effect, so it is a separate chunk that most
// pages never download.
//
// The robot is never frozen: small idle clips (breathing, blinking, looking around, a head tilt) take turns with a
// cross-fade, and a mood plays a bigger clip once (a greeting, thinking, a celebration) before settling back to idle.
import { useEffect, useRef, useState } from 'react';

type Mood = 'idle' | 'greet' | 'think' | 'correct' | 'celebrate';
type Props = { clip?: string; size?: 'normal' | 'compact' | 'small'; alt?: string; mood?: Mood };

const IDLES = ['IdleBody', 'IdleBreathing', 'HeadMoves', 'LookAround', 'Idle', 'Blink'];
const MOODS: Record<Exclude<Mood, 'idle'>, string> = { greet: 'Greet', think: 'Think', correct: 'CorrectAnswer', celebrate: 'Celebrate' };

export default function Robot3D({ clip = 'Idle', size = 'normal', alt = '', mood = 'idle' }: Props) {
  const host = useRef<HTMLDivElement | null>(null);
  const [live, setLive] = useState(false);
  const pixels = size === 'compact' ? 160 : size === 'small' ? 112 : 220;
  const bigMood = useRef<Mood>('idle');

  useEffect(() => { bigMood.current = mood; }, [mood]);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const nav = navigator as Navigator & { connection?: { saveData?: boolean }; deviceMemory?: number };
    const asked = document.documentElement.dataset.saver === 'saver' || document.documentElement.dataset.motion === 'reduce';
    const weak = asked || nav.connection?.saveData === true || (nav.deviceMemory ?? 8) < 4;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let dead = false;
    let raf = 0;
    let stop = () => {};

    const io = new IntersectionObserver((rows) => {
      if (dead || !rows.some((r) => r.isIntersecting)) return;
      io.disconnect();
      if (weak) return;
      void (async () => {
        try {
          const THREE = await import('three');
          const [{ GLTFLoader }, { DRACOLoader }] = await Promise.all([
            import('three/examples/jsm/loaders/GLTFLoader.js'),
            import('three/examples/jsm/loaders/DRACOLoader.js'),
          ]);
          if (dead) return;
          const scene = new THREE.Scene();
          const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
          const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
          renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
          renderer.setSize(pixels, pixels);
          renderer.outputColorSpace = THREE.SRGBColorSpace;
          el.appendChild(renderer.domElement);
          scene.add(new THREE.HemisphereLight(0xffffff, 0x334155, 1.7));
          const key = new THREE.DirectionalLight(0xffffff, 1.5);
          key.position.set(2, 3.5, 4);
          scene.add(key);
          const draco = new DRACOLoader();
          draco.setDecoderPath('/robot/draco/');
          const loader = new GLTFLoader();
          loader.setDRACOLoader(draco);
          const gltf = await loader.loadAsync('/robot/luxa.glb');
          if (dead) { draco.dispose(); renderer.dispose(); return; }
          const model = gltf.scene;
          scene.add(model);
          const bounds = new THREE.Box3().setFromObject(model);
          const middle = bounds.getCenter(new THREE.Vector3());
          const tall = bounds.getSize(new THREE.Vector3()).y || 1;
          model.position.sub(middle);
          camera.position.set(0, tall * 0.1, tall * 2.1);
          camera.lookAt(0, 0, 0);
          const mixer = new THREE.AnimationMixer(model);
          const actions = new Map(gltf.animations.map((a) => [a.name, mixer.clipAction(a)]));
          const idles = IDLES.filter((n) => actions.has(n));
          const first = actions.get(clip) ?? (idles[0] ? actions.get(idles[0]) : undefined);
          let current = first ?? null;
          current?.reset().play();
          const oneShot = (name: string) => {
            const a = actions.get(name);
            if (!a) return;
            a.reset();
            a.setLoop(THREE.LoopOnce, 1);
            a.clampWhenFinished = true;
            a.crossFadeFrom(current as never, 0.25, false).play();
            current = a;
          };
          let since = 0;
          let moodSeen: Mood = 'idle';
          const clock = new THREE.Clock();
          const step = () => {
            const dt = Math.min(clock.getDelta(), 0.1);
            mixer.update(dt);
            since += dt;
            // a new mood plays its clip once, then the idle rotation takes over again
            if (bigMood.current !== moodSeen) {
              moodSeen = bigMood.current;
              if (moodSeen !== 'idle') oneShot(MOODS[moodSeen]);
            }
            // the idle rotation: a small clip every few seconds, cross-faded, never the same one twice
            if (since > 3.4 && idles.length > 1) {
              since = 0;
              const others = idles.filter((n) => actions.get(n) !== current);
              const name = others[Math.floor(Math.random() * others.length)];
              const a = actions.get(name);
              if (a) {
                a.reset().setLoop(THREE.LoopRepeat, Infinity).play();
                if (current) a.crossFadeFrom(current, 0.6, false);
                current = a;
              }
            }
            renderer.render(scene, camera);
          };
          if (reduced) {
            mixer.update(0);
            renderer.render(scene, camera);
          } else {
            const loop = () => { if (dead) return; step(); raf = requestAnimationFrame(loop); };
            raf = requestAnimationFrame(loop);
          }
          setLive(true);
          stop = () => {
            dead = true;
            cancelAnimationFrame(raf);
            mixer.stopAllAction();
            scene.clear();
            renderer.dispose();
            draco.dispose();
            el.replaceChildren();
          };
        } catch {
          // anything unexpected leaves the still image in place, which is the intended fallback
        }
      })();
    }, { rootMargin: '200px' });
    io.observe(el);

    return () => {
      dead = true;
      io.disconnect();
      cancelAnimationFrame(raf);
      stop();
    };
  }, [clip, size, pixels]);

  return (
    <div className={'robot3d ' + size + (live ? ' live' : '')} ref={host} role="img" aria-label={alt}>
      <img className="robot3d-still" src="/robot/luxa-poster.png" alt={alt} width={pixels} height={pixels} loading="lazy" decoding="async" />
    </div>
  );
}
