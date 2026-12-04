import type { HostileBehaviourCard } from '$lib/domain';

// Non-eager glob: the behaviour cards ship as their own chunk, fetched on the first tab
// press alongside the unit catalogs the card's icon and stats popup need.
const hostileModules = import.meta.glob('./content/hostiles/*.json') as Record<
	string,
	() => Promise<{ default: HostileBehaviourCard[] }>
>;

export async function loadHostiles(): Promise<HostileBehaviourCard[]> {
	const modules = await Promise.all(Object.values(hostileModules).map((load) => load()));
	return modules.flatMap((module) => module.default);
}
