import './style.css';
import { createZonePicker } from './zone-picker';
import { setupZoneMap } from './zone-map';
import { setupStickyCta } from './sticky-cta';

const zoneList = document.querySelector<HTMLElement>('.zone-list');
const zoneMap = document.querySelector<HTMLElement>('.zone-map');
if (zoneList && zoneMap) {
  setupZoneMap(zoneMap, createZonePicker(zoneList));
}

const sticky = document.querySelector<HTMLElement>('.sticky-cta');
const heroActions = document.querySelector('.hero__actions');
const register = document.querySelector('.register');
if (sticky && heroActions && register) {
  setupStickyCta(sticky, [heroActions, register]);
}
