type Trigger = { progress: number };
type Gsap = { registerPlugin(plugin: unknown): void };
type ScrollTrigger = {
  create(options: {
    trigger: Element;
    start: string;
    end: string;
    onUpdate(self: Trigger): void;
  }): unknown;
};

const TURN = 110;

const read = (file: string) =>
  new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = document.body.dataset.siteRoot + 'vendor/gsap/' + file;
    script.addEventListener('load', resolve);
    script.addEventListener('error', reject);
    document.head.append(script);
  });

// The aircraft turns while the hangar goes by, so that it is seen from more than one side
// (DA-FR-235). The library is read when the hangar comes near.
export function turnWithScroll(stage: HTMLElement | null): void {
  if (!stage) return;
  let ready = false;
  const near = new IntersectionObserver(
    async (entries) => {
      if (!entries.some(({ isIntersecting }) => isIntersecting)) return;
      if (ready || !window.DKAviation.motion) return;
      ready = true;
      near.disconnect();
      try {
        await read('gsap.min.js');
        await read('ScrollTrigger.min.js');
      } catch {
        return; // The aircraft turns by itself and by hand as before.
      }
      const { gsap, ScrollTrigger } = globalThis as unknown as {
        gsap: Gsap;
        ScrollTrigger: ScrollTrigger;
      };
      gsap.registerPlugin(ScrollTrigger);
      let before: number | undefined;
      ScrollTrigger.create({
        trigger: stage,
        start: 'top bottom',
        end: 'bottom top',
        onUpdate({ progress }) {
          const detail = (progress - (before ?? progress)) * TURN;
          before = progress;
          if (detail && window.DKAviation.motion)
            document.dispatchEvent(new CustomEvent('aviation:turn', { detail }));
        },
      });
    },
    { rootMargin: '500px' },
  );
  near.observe(stage);
}
