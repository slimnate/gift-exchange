export const INTERESTS = [
	'Auto / Cars',
	'Outdoor / Camping / Hiking',
	'Makeup / Beauty',
	'Games (Board, Video, Card)',
	'Books / Reading',
	'Cooking / Kitchen',
	'Tech / Gadgets',
	'Fashion / Clothing',
	'Home / Decor',
	'Sports / Fitness',
	'Music / Instruments',
	'Crafts / DIY',
	'Coffee / Tea',
	'Pets',
	'Kids / Family',
	'Experiences / Activities',
	'Other',
] as const;

export const INTEREST_SET: ReadonlySet<string> = new Set(INTERESTS);

export const SUGGESTIONS: Record<string, string[]> = {
	'Auto / Cars': [
		'Microfiber wash kit',
		'Phone mount or trunk organizer',
		'Nice keychain or tire gauge',
		'Detailing spray they will actually use',
	],
	'Outdoor / Camping / Hiking': [
		'Merino socks or a camp mug',
		'Headlamp with a red mode',
		'Packable sit pad',
		'Trail snacks from a local shop',
	],
	'Makeup / Beauty': [
		'A lip or cheek tint in a everyday shade',
		'Scented hand cream',
		'Soft hair clips or a silk scrunchie',
		'Mini fragrance sample set',
	],
	'Games (Board, Video, Card)': [
		'A two-player card game',
		'Nice dice or a card sleeve pack',
		'Co-op board game that plays in under an hour',
		'Gift card toward a game they mentioned',
	],
	'Books / Reading': [
		'A paperback from an author they like',
		'Book light or a handsome bookmark',
		'Reading journal',
		'Bookstore gift card',
	],
	'Cooking / Kitchen': [
		'Fancy salt, chili crisp, or olive oil',
		'A wooden spoon or bench scraper',
		'Linen tea towel set',
		'Small-batch hot sauce',
	],
	'Tech / Gadgets': [
		'Cable organizer or a good charging brick',
		'Webcam cover and lens cloth',
		'Compact power bank',
		'Desk lamp with warm light',
	],
	'Fashion / Clothing': [
		'Wool socks or a soft beanie',
		'Leather key fob or belt',
		'Scarf in a color they wear',
		'Gift card to a shop they like',
	],
	'Home / Decor': [
		'Candle or room spray',
		'Small plant in a simple pot',
		'Picture frame',
		'Linen napkin set',
	],
	'Sports / Fitness': [
		'Insulated water bottle',
		'Resistance band or jump rope',
		'Nice gym socks',
		'Massage ball',
	],
	'Music / Instruments': [
		'Picks, strings, or reeds they go through',
		'Vinyl or a band tee',
		'Instrument stand accessory',
		'Concert poster print',
	],
	'Crafts / DIY': [
		'Quality colored pencils or yarn',
		'Washi tape and a small notebook',
		'Cutting mat or a sharp craft knife',
		'Project bag',
	],
	'Coffee / Tea': [
		'Beans or tea from a local roaster',
		'A mug they will reach for daily',
		'Reusable coffee filter or infuser',
		'Syrup or honey flight',
	],
	Pets: [
		'High-quality treats',
		'Tough toy or a puzzle feeder',
		'Bandana or leash',
		'Photo of their pet in a small frame',
	],
	'Kids / Family': [
		'Board game the whole house can play',
		'Cozy throw blanket',
		'Experience ticket for a family outing',
		'Personalized ornament or print',
	],
	'Experiences / Activities': [
		'Ticket or class gift card',
		'Picnic kit',
		'Nice map or guidebook for somewhere nearby',
		'IOU for a planned afternoon together',
	],
	Other: [
		'Something small from their free-text note',
		'A consumable they will finish and enjoy',
		'A handwritten note with the gift',
	],
};

export function suggestionsFor(interests: string[]): { tag: string; ideas: string[] }[] {
	const groups: { tag: string; ideas: string[] }[] = [];
	for (const tag of interests) {
		const ideas = SUGGESTIONS[tag];
		if (ideas !== undefined && ideas.length > 0) {
			groups.push({ tag, ideas });
		}
	}
	return groups;
}
