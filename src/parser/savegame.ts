// Zero-eval protobuf decoder for Sims 4 SaveGameData (FileSerialization_pb2 + SimObjectAttributes_pb2).

import { ProtoReader } from "./proto";

export interface RawSaveSlotData {
  slotId: bigint | null;
  slotName: string | null;
  timestamp: bigint | null;
  activeHouseholdId: bigint | null;
}

export interface RawFamilyRelation {
  relationType: number;
  simId: bigint;
}

export interface RawRelationship {
  targetId: bigint;
  value: number | null;
  bits: bigint[];
}

export interface RawSkill {
  nameHash: bigint;
  value: number;
}

export interface RawCareer {
  careerUid: number | null;
  trackUid: number | null;
  trackLevel: number;
  userDisplayLevel: number;
  attendedWork: boolean;
  companyNameHash: bigint;
  pendingPromotion: boolean;
  joinTime: bigint;
}

export interface RawDeathTracker {
  deathType: number;
  deathTime: bigint;
}

export interface RawSimAttributes {
  familyRelations: RawFamilyRelation[];
  relationships: RawRelationship[];
  traitIds: bigint[];
  skills: RawSkill[];
  careers: RawCareer[];
  death: RawDeathTracker | null;
  occultTypes: number;
}

export interface RawSimData {
  simId: bigint;
  worldId: number | null;
  householdId: bigint | null;
  firstName: string;
  lastName: string;
  gender: number | null;
  age: number | null;
  extendedSpecies: number | null;
  significantOther: bigint | null;
  primaryAspiration: bigint;
  attributes: RawSimAttributes | null;
}

export interface RawHouseholdData {
  householdId: bigint | null;
  name: string | null;
  homeZone: bigint | null;
  money: bigint | null;
  simIds: bigint[];
  isNpc: boolean;
  hidden: boolean;
}

export interface RawZoneData {
  zoneId: bigint | null;
  name: string | null;
  worldId: number | null;
  householdId: bigint | null;
  neighborhoodId: bigint | null;
}

export interface RawNeighborhoodData {
  neighborhoodId: bigint | null;
  name: string | null;
}

export interface RawSaveGameData {
  saveSlot: RawSaveSlotData | null;
  neighborhoods: RawNeighborhoodData[];
  households: RawHouseholdData[];
  sims: RawSimData[];
  zones: RawZoneData[];
}

function decodeSaveSlot(r: ProtoReader): RawSaveSlotData {
  const out: RawSaveSlotData = {
    slotId: null,
    slotName: null,
    timestamp: null,
    activeHouseholdId: null,
  };
  while (r.hasMore()) {
    const { fieldNumber, wireType } = r.readTag();
    if (fieldNumber === 1 && wireType === 1) out.slotId = r.readFixed64();
    else if (fieldNumber === 9 && wireType === 2) out.slotName = r.readString();
    else if (fieldNumber === 10 && wireType === 0) out.timestamp = r.readUint64Varint();
    else if (fieldNumber === 11 && wireType === 0) out.activeHouseholdId = r.readUint64Varint();
    else r.skipField(wireType);
  }
  return out;
}

function decodeIdList(r: ProtoReader, out: bigint[]): void {
  while (r.hasMore()) {
    const { fieldNumber, wireType } = r.readTag();
    if (fieldNumber === 1 && wireType === 1) out.push(r.readFixed64());
    else if (fieldNumber === 1 && wireType === 2) r.readPackedFixed64(out);
    else r.skipField(wireType);
  }
}

function decodeHousehold(r: ProtoReader): RawHouseholdData {
  const out: RawHouseholdData = {
    householdId: null,
    name: null,
    homeZone: null,
    money: null,
    simIds: [],
    isNpc: false,
    hidden: false,
  };
  while (r.hasMore()) {
    const { fieldNumber, wireType } = r.readTag();
    if (fieldNumber === 2 && wireType === 1) out.householdId = r.readFixed64();
    else if (fieldNumber === 3 && wireType === 2) out.name = r.readString();
    else if (fieldNumber === 4 && wireType === 1) out.homeZone = r.readFixed64();
    else if (fieldNumber === 5 && wireType === 0) out.money = r.readUint64Varint();
    else if (fieldNumber === 11 && wireType === 2) decodeIdList(r.readSubReader(), out.simIds);
    else if (fieldNumber === 14 && wireType === 0) out.isNpc = r.readBool();
    else if (fieldNumber === 26 && wireType === 0) out.hidden = r.readBool();
    else r.skipField(wireType);
  }
  return out;
}

function decodeZone(r: ProtoReader): RawZoneData {
  const out: RawZoneData = {
    zoneId: null,
    name: null,
    worldId: null,
    householdId: null,
    neighborhoodId: null,
  };
  while (r.hasMore()) {
    const { fieldNumber, wireType } = r.readTag();
    if (fieldNumber === 1 && wireType === 1) out.zoneId = r.readFixed64();
    else if (fieldNumber === 2 && wireType === 2) out.name = r.readString();
    else if (fieldNumber === 3 && wireType === 0) out.worldId = r.readUint32Varint();
    else if (fieldNumber === 6 && wireType === 1) out.householdId = r.readFixed64();
    else if (fieldNumber === 10 && wireType === 1) out.neighborhoodId = r.readFixed64();
    else r.skipField(wireType);
  }
  return out;
}

function decodeNeighborhood(r: ProtoReader): RawNeighborhoodData {
  const out: RawNeighborhoodData = { neighborhoodId: null, name: null };
  while (r.hasMore()) {
    const { fieldNumber, wireType } = r.readTag();
    if (fieldNumber === 1 && wireType === 1) out.neighborhoodId = r.readFixed64();
    else if (fieldNumber === 3 && wireType === 2) out.name = r.readString();
    else r.skipField(wireType);
  }
  return out;
}

function decodeFamilyRelation(r: ProtoReader): RawFamilyRelation {
  let relationType = 0;
  let simId = 0n;
  while (r.hasMore()) {
    const { fieldNumber, wireType } = r.readTag();
    if (fieldNumber === 1 && wireType === 0) relationType = r.readUint32Varint();
    else if (fieldNumber === 2 && wireType === 0) simId = r.readUint64Varint();
    else r.skipField(wireType);
  }
  return { relationType, simId };
}

function decodeGenealogyTracker(r: ProtoReader, out: RawFamilyRelation[]): void {
  while (r.hasMore()) {
    const { fieldNumber, wireType } = r.readTag();
    if (fieldNumber === 1 && wireType === 2) out.push(decodeFamilyRelation(r.readSubReader()));
    else r.skipField(wireType);
  }
}

function decodeRelationship(r: ProtoReader): RawRelationship {
  const out: RawRelationship = { targetId: 0n, value: null, bits: [] };
  while (r.hasMore()) {
    const { fieldNumber, wireType } = r.readTag();
    if (fieldNumber === 1 && wireType === 0) out.targetId = r.readUint64Varint();
    else if (fieldNumber === 2 && wireType === 5) out.value = r.readFloat32();
    else if (fieldNumber === 3 && wireType === 0) out.bits.push(r.readUint64Varint());
    else if (fieldNumber === 3 && wireType === 2) r.readPackedUint64(out.bits);
    else r.skipField(wireType);
  }
  return out;
}

function decodeRelationshipTracker(r: ProtoReader, out: RawRelationship[]): void {
  while (r.hasMore()) {
    const { fieldNumber, wireType } = r.readTag();
    if (fieldNumber === 1 && wireType === 2) out.push(decodeRelationship(r.readSubReader()));
    else r.skipField(wireType);
  }
}

function decodeTraitTracker(r: ProtoReader, out: bigint[]): void {
  while (r.hasMore()) {
    const { fieldNumber, wireType } = r.readTag();
    if (fieldNumber === 1 && wireType === 0) out.push(r.readUint64Varint());
    else if (fieldNumber === 1 && wireType === 2) r.readPackedUint64(out);
    else r.skipField(wireType);
  }
}

function decodeSkill(r: ProtoReader): RawSkill {
  let nameHash = 0n;
  let value = 0;
  while (r.hasMore()) {
    const { fieldNumber, wireType } = r.readTag();
    if (fieldNumber === 1 && wireType === 0) nameHash = r.readUint64Varint();
    else if (fieldNumber === 2 && wireType === 5) value = r.readFloat32();
    else r.skipField(wireType);
  }
  return { nameHash, value };
}

function decodeSkillTracker(r: ProtoReader, out: RawSkill[]): void {
  while (r.hasMore()) {
    const { fieldNumber, wireType } = r.readTag();
    if (fieldNumber === 1 && wireType === 2) out.push(decodeSkill(r.readSubReader()));
    else r.skipField(wireType);
  }
}

function decodeCareer(r: ProtoReader): RawCareer {
  const out: RawCareer = {
    careerUid: null,
    trackUid: null,
    trackLevel: 0,
    userDisplayLevel: 0,
    attendedWork: false,
    companyNameHash: 0n,
    pendingPromotion: false,
    joinTime: 0n,
  };
  while (r.hasMore()) {
    const { fieldNumber, wireType } = r.readTag();
    if (fieldNumber === 1 && wireType === 0) out.careerUid = r.readUint32Varint();
    else if (fieldNumber === 2 && wireType === 0) out.trackUid = r.readUint32Varint();
    else if (fieldNumber === 3 && wireType === 0) out.trackLevel = r.readUint32Varint();
    else if (fieldNumber === 4 && wireType === 0) out.userDisplayLevel = r.readUint32Varint();
    else if (fieldNumber === 5 && wireType === 0) out.attendedWork = r.readBool();
    else if (fieldNumber === 9 && wireType === 0) out.companyNameHash = r.readUint64Varint();
    else if (fieldNumber === 16 && wireType === 0) out.pendingPromotion = r.readBool();
    else if (fieldNumber === 17 && wireType === 0) out.joinTime = r.readInt64Varint();
    else r.skipField(wireType);
  }
  return out;
}

function decodeSimCareers(r: ProtoReader, out: RawCareer[]): void {
  while (r.hasMore()) {
    const { fieldNumber, wireType } = r.readTag();
    if (fieldNumber === 1 && wireType === 2) out.push(decodeCareer(r.readSubReader()));
    else r.skipField(wireType);
  }
}

function decodeDeathTracker(r: ProtoReader): RawDeathTracker {
  let deathType = 0;
  let deathTime = 0n;
  while (r.hasMore()) {
    const { fieldNumber, wireType } = r.readTag();
    if (fieldNumber === 1 && wireType === 0) deathType = r.readUint32Varint();
    else if (fieldNumber === 2 && wireType === 0) deathTime = r.readUint64Varint();
    else r.skipField(wireType);
  }
  return { deathType, deathTime };
}

function decodeOccultTracker(r: ProtoReader): number {
  let occultTypes = 0;
  while (r.hasMore()) {
    const { fieldNumber, wireType } = r.readTag();
    if (fieldNumber === 1 && wireType === 0) occultTypes = r.readUint32Varint();
    else r.skipField(wireType);
  }
  return occultTypes;
}

function decodeSimAttributes(r: ProtoReader): RawSimAttributes {
  const out: RawSimAttributes = {
    familyRelations: [],
    relationships: [],
    traitIds: [],
    skills: [],
    careers: [],
    death: null,
    occultTypes: 0,
  };
  while (r.hasMore()) {
    const { fieldNumber, wireType } = r.readTag();
    if (fieldNumber === 1 && wireType === 2) decodeRelationshipTracker(r.readSubReader(), out.relationships);
    else if (fieldNumber === 7 && wireType === 2) out.death = decodeDeathTracker(r.readSubReader());
    else if (fieldNumber === 10 && wireType === 2) decodeTraitTracker(r.readSubReader(), out.traitIds);
    else if (fieldNumber === 12 && wireType === 2) decodeSimCareers(r.readSubReader(), out.careers);
    else if (fieldNumber === 13 && wireType === 2) decodeSkillTracker(r.readSubReader(), out.skills);
    else if (fieldNumber === 14 && wireType === 2) decodeGenealogyTracker(r.readSubReader(), out.familyRelations);
    else if (fieldNumber === 17 && wireType === 2) out.occultTypes = decodeOccultTracker(r.readSubReader());
    else r.skipField(wireType);
  }
  return out;
}

function decodeSim(r: ProtoReader): RawSimData {
  const out: RawSimData = {
    simId: 0n,
    worldId: null,
    householdId: null,
    firstName: "",
    lastName: "",
    gender: null,
    age: null,
    extendedSpecies: null,
    significantOther: null,
    primaryAspiration: 0n,
    attributes: null,
  };
  while (r.hasMore()) {
    const { fieldNumber, wireType } = r.readTag();
    if (fieldNumber === 1 && wireType === 1) out.simId = r.readFixed64();
    else if (fieldNumber === 3 && wireType === 0) out.worldId = r.readUint32Varint();
    else if (fieldNumber === 4 && wireType === 1) out.householdId = r.readFixed64();
    else if (fieldNumber === 5 && wireType === 2) out.firstName = r.readString();
    else if (fieldNumber === 6 && wireType === 2) out.lastName = r.readString();
    else if (fieldNumber === 7 && wireType === 0) out.gender = r.readUint32Varint();
    else if (fieldNumber === 8 && wireType === 0) out.age = r.readUint32Varint();
    else if (fieldNumber === 15 && wireType === 1) out.significantOther = r.readFixed64();
    else if (fieldNumber === 30 && wireType === 2) out.attributes = decodeSimAttributes(r.readSubReader());
    else if (fieldNumber === 34 && wireType === 0) out.primaryAspiration = r.readUint64Varint();
    else if (fieldNumber === 60 && wireType === 0) out.extendedSpecies = r.readUint32Varint();
    else r.skipField(wireType);
  }
  return out;
}

export function decodeSaveGameData(blob: Uint8Array): RawSaveGameData {
  const reader = new ProtoReader(blob);
  const out: RawSaveGameData = {
    saveSlot: null,
    neighborhoods: [],
    households: [],
    sims: [],
    zones: [],
  };
  while (reader.hasMore()) {
    const { fieldNumber, wireType } = reader.readTag();
    if (fieldNumber === 2 && wireType === 2) out.saveSlot = decodeSaveSlot(reader.readSubReader());
    else if (fieldNumber === 4 && wireType === 2) out.neighborhoods.push(decodeNeighborhood(reader.readSubReader()));
    else if (fieldNumber === 5 && wireType === 2) out.households.push(decodeHousehold(reader.readSubReader()));
    else if (fieldNumber === 6 && wireType === 2) out.sims.push(decodeSim(reader.readSubReader()));
    else if (fieldNumber === 7 && wireType === 2) out.zones.push(decodeZone(reader.readSubReader()));
    else reader.skipField(wireType);
  }
  return out;
}
