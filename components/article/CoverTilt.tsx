import {
  SensorType,
  useAnimatedReaction,
  useAnimatedSensor,
  type SharedValue,
} from 'react-native-reanimated';

/** A turn of about fifteen degrees reaches the edge of the movement. */
const REACH_PER_RADIAN = 3.6;
/** Holding still, however the phone is held, is the middle again after a few seconds. */
const RECENTRE_SECONDS = 2.5;
/** Below this the phone is lying still and the reading is noise. */
const STILL_RADIANS_PER_SECOND = 0.02;
const LONGEST_STEP_SECONDS = 0.05;

interface CoverTiltProps {
  tiltX: SharedValue<number>;
  tiltY: SharedValue<number>;
}

/**
 * Turns the phone's own movement into a place to look from. Mounted only while
 * the photograph is in sight: the sensor runs for as long as this does.
 */
export function CoverTilt({ tiltX, tiltY }: CoverTiltProps): null {
  const { sensor } = useAnimatedSensor(SensorType.GYROSCOPE);

  useAnimatedReaction(
    () => ({ turn: sensor.get(), at: performance.now() }),
    ({ turn }, previous) => {
      if (!previous) return;
      const seconds = Math.min(LONGEST_STEP_SECONDS, (performance.now() - previous.at) / 1000);
      const settle = (tilt: SharedValue<number>, speed: number) => {
        const held = tilt.get() * (1 - seconds / RECENTRE_SECONDS);
        const moved =
          Math.abs(speed) < STILL_RADIANS_PER_SECOND ? 0 : speed * seconds * REACH_PER_RADIAN;
        const next = Math.min(1, Math.max(-1, held + moved));
        tilt.set(Math.abs(next) < 0.001 ? 0 : next);
      };
      // The viewer on the left of the picture sees near things to the right of far
      // ones, and the viewer above it sees them lower.
      settle(tiltX, turn.y);
      settle(tiltY, turn.x);
    },
  );

  return null;
}
