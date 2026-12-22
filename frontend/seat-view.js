import { Vector3 } from 'three';
import { ICE_LENGTH, ICE_WIDTH, ICE_Y } from './rink.js';

const EYE_HEIGHT = 1.22;
const EYE_FORWARD = .16;

export function seatView({ p, inward }) {
  const eye = p.clone().addScaledVector(inward, EYE_FORWARD);
  eye.y += EYE_HEIGHT;
  // Keep the section's natural facing direction, with a slight turn toward
  // play. The target stays on the ice, so tier height changes the viewing angle.
  const towardsPlay = new Vector3(-p.x, 0, -p.z).normalize();
  const heading = inward.clone().lerp(towardsPlay, .62).normalize();
  const level = Math.max(Math.abs(heading.x) / (ICE_LENGTH / 2), Math.abs(heading.z) / (ICE_WIDTH / 2));
  const distance = Math.max(15, p.length() - 0.12 / level);
  const focus = eye.clone().addScaledVector(heading, distance);
  focus.y = ICE_Y;
  return { eye, focus };
}
