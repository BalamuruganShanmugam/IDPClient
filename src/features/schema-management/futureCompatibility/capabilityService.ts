export type CapabilityName = 'versionHistory' | 'packageApi' | 'packagePersistence' | 'packageCrud';

export type CapabilityState = {
  name: CapabilityName;
  available: boolean;
  message: string;
};

const capabilityStates: Record<CapabilityName, CapabilityState> = {
  versionHistory: { name: 'versionHistory', available: false, message: 'Version History is not yet available.' },
  packageApi: { name: 'packageApi', available: false, message: 'Package API capabilities are not yet available.' },
  packagePersistence: { name: 'packagePersistence', available: false, message: 'Package persistence is not yet available.' },
  packageCrud: { name: 'packageCrud', available: false, message: 'Package CRUD capabilities are not yet available.' },
};

export function getCapabilityState(name: CapabilityName): CapabilityState {
  return capabilityStates[name];
}

export function isCapabilityAvailable(name: CapabilityName): boolean {
  return getCapabilityState(name).available;
}

export function getCapabilityNotice(name: CapabilityName) {
  const state = getCapabilityState(name);
  return state.available ? null : { label: 'Capability Notice', message: state.message };
}
