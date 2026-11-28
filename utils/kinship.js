import { getAncestorData, getSessionRevision, isUnlocked, onAccessLocked } from './privacy';
import { createFamilyTree, getPersonDetails } from './family-tree';

let members;
let branchStats;
let memberRevision = -1;

onAccessLocked(() => {
  members = null;
  branchStats = null;
  memberRevision = -1;
});

export function getFamilyMembers() {
  if (!isUnlocked()) return [];
  if (!members || memberRevision !== getSessionRevision()) {
    members = createFamilyTree(getAncestorData());
    branchStats = null;
    memberRevision = getSessionRevision();
  }
  return members;
}

export function getMemberSummary(id) {
  const nodes = getFamilyMembers();
  const member = nodes[id];
  if (!member) return null;
  return {
    id: member.id,
    name: member.name,
    level: member.level,
    parentName: member.parentId === null ? '始祖' : nodes[member.parentId].name,
  };
}

export function getAncestorPath(id) {
  const nodes = getFamilyMembers();
  const path = [];
  let member = nodes[id];
  while (member) {
    path.push(getMemberSummary(member.id));
    member = member.parentId === null ? null : nodes[member.parentId];
  }
  return path.reverse();
}

export function findCommonAncestor(firstId, secondId) {
  const firstPath = getAncestorPath(firstId);
  const secondPath = getAncestorPath(secondId);
  let sharedLength = 0;
  while (
    sharedLength < firstPath.length &&
    sharedLength < secondPath.length &&
    firstPath[sharedLength].id === secondPath[sharedLength].id
  ) {
    sharedLength++;
  }
  if (!sharedLength) return null;
  const ancestor = firstPath[sharedLength - 1];
  return {
    ancestor,
    firstDistance: firstPath.length - sharedLength,
    secondDistance: secondPath.length - sharedLength,
    firstPath: firstPath.slice(sharedLength - 1),
    secondPath: secondPath.slice(sharedLength - 1),
  };
}

export function getBranchStats(id) {
  const nodes = getFamilyMembers();
  if (!branchStats) {
    branchStats = [];
    for (let index = nodes.length - 1; index >= 0; index--) {
      const member = nodes[index];
      const stats = {
        total: 1,
        male: member.sex === 1 ? 1 : 0,
        female: member.sex === 2 ? 1 : 0,
        lastLevel: member.level,
      };
      member.children.forEach(childId => {
        const child = branchStats[childId];
        stats.total += child.total;
        stats.male += child.male;
        stats.female += child.female;
        stats.lastLevel = Math.max(stats.lastLevel, child.lastLevel);
      });
      branchStats[index] = stats;
    }
  }
  return branchStats[id] || null;
}

export function openPersonDetails(id) {
  const nodes = getFamilyMembers();
  if (!nodes[id]) return;
  const details = getPersonDetails(nodes, id);
  wx.navigateTo({
    url: '/pages/index/user-details/user-details',
    success: result => result.eventChannel.emit('data', details),
  });
}
