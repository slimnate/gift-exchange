export const INTERESTS = [
	'Auto / Cars',
	'Outdoor / Camping / Hiking',
	'Fishing',
	'Cycling',
	'Sports / Fitness',
	'Makeup / Beauty',
	'Wellness / Self-care',
	'Games (Board, Video, Card)',
	'Puzzles',
	'Books / Reading',
	'Movies / TV',
	'Music / Instruments',
	'Cooking / Kitchen',
	'Baking',
	'Grilling',
	'Coffee / Tea',
	'Wine / Cocktails',
	'Tech / Gadgets',
	'Photography',
	'Fashion / Clothing',
	'Home / Decor',
	'Gardening / Plants',
	'Crafts / DIY',
	'Art / Drawing',
	'Sewing / Knitting',
	'Tools / Workshop',
	'Stationery',
	'Pets',
	'Kids / Family',
	'Travel',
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
	Fishing: [
		'A small tackle organizer',
		'Polarized sunglasses',
		'Hand warmers and a neck gaiter',
		'Gift card to a local bait shop',
	],
	Cycling: [
		'Cycling socks',
		'A pocket multi-tool',
		'Phone mount for the bars',
		'Chain lube and a shop rag',
	],
	'Wellness / Self-care': [
		'A bath soak or nice lotion',
		'Soft socks and an eye mask',
		'Herbal tea and a small journal',
		'Gift card for a yoga class or massage',
	],
	'Makeup / Beauty': [
		'A lip or cheek tint in a everyday shade',
		'Scented hand cream',
		'Soft hair clips or a silk scrunchie',
		'Mini fragrance sample set',
	],
	Puzzles: [
		'A 500-piece puzzle with art they would like',
		'Puzzle mat or a roll of glue',
		'A wooden brain teaser',
		'Crossword or logic puzzle book',
	],
	'Games (Board, Video, Card)': [
		'A two-player card game',
		'Nice dice or a card sleeve pack',
		'Co-op board game that plays in under an hour',
		'Gift card toward a game they mentioned',
	],
	'Movies / TV': [
		'A blanket for the couch',
		'Popcorn seasoning set',
		'A film they mentioned',
		'A tray or coasters for movie night',
	],
	'Books / Reading': [
		'A paperback from an author they like',
		'Book light or a handsome bookmark',
		'Reading journal',
		'Bookstore gift card',
	],
	Baking: [
		'A bench scraper and a sturdy spatula',
		'Vanilla, chocolate, or a local baking mix',
		'Linen apron',
		'Piping tips or a set of cookie cutters',
	],
	Grilling: [
		'A thermometer that stays in while it cooks',
		'A rub or sauce they will actually use',
		'Grill tongs that are not flimsy',
		'Heat-resistant gloves',
	],
	'Cooking / Kitchen': [
		'Fancy salt, chili crisp, or olive oil',
		'A wooden spoon or bench scraper',
		'Linen tea towel set',
		'Small-batch hot sauce',
	],
	Photography: [
		'Lens cloth and a blower',
		'A comfortable strap',
		'A print of a photo they took, in a simple frame',
		'A small photo album',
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
	'Gardening / Plants': [
		'Gloves that fit',
		'Pruners',
		'Seeds or a bulb they can plant',
		'A simple pot and saucer',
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
	'Art / Drawing': [
		'A sketchbook with paper they like',
		'A few good pencils or pens',
		'Kneaded eraser and a sharpener',
		'A small set of paints or markers',
	],
	'Sewing / Knitting': [
		'Yarn or thread in a color they use',
		'Stitch markers or a needle gauge',
		'Scissors kept for fabric only',
		'A project bag',
	],
	'Tools / Workshop': [
		'A sharp utility knife or a tape measure',
		'Mechanic gloves',
		'Shop towels and a gentle hand cleaner',
		'A driver or bit set they have mentioned',
	],
	Stationery: [
		'A pen they will keep',
		'A notebook with paper that feels good',
		'Washi tape, stickers, or a stamp',
		'A letter set or a desk pad',
	],
	'Crafts / DIY': [
		'Quality colored pencils or yarn',
		'Washi tape and a small notebook',
		'Cutting mat or a sharp craft knife',
		'Project bag',
	],
	'Wine / Cocktails': [
		'A stopper or pourer they will keep',
		'Two glasses they will actually use',
		'Bitters or a small syrup set',
		'A bottle within the budget',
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
	Travel: [
		'A packing cube',
		'Luggage tag',
		'Compact toiletry bottles',
		'A guidebook for somewhere they want to go',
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

export const WHITE_ELEPHANT_IDEAS = [
	'A single fancy spoon, gift-wrapped with no explanation',
	'A rock with googly eyes and a handwritten birth certificate',
	'A puzzle that is one piece',
	'A whoopee cushion in a ring box',
	'A trophy engraved "Most Improved at Opening This"',
	'Socks that are both for the left foot',
	'A plastic plant with a full care guide',
	'A calendar that only has Tuesdays',
	'A framed stock photo labeled "Our Family"',
	'A banana taped to the box, titled "Art"',
	'A candle labeled "Gift Bag Interior"',
	'A tiny broom labeled "For sweeping problems under the rug"',
	'A book with one word, printed very large',
	'A coupon for "I will sigh supportively one time"',
	'Noise-making slippers',
	'A $1 gift card to somewhere inconvenient',
	'An instruction manual for a product that does not exist',
	'A certificate appointing them Mayor of the Living Room',
	'A snow globe of a parking lot',
	'A potato presented like jewelry',
] as const;

export function anotherElephantIdea(current: number): number {
	const count = WHITE_ELEPHANT_IDEAS.length;
	if (count < 2) return current;
	let next = current;
	while (next === current) {
		next = Math.floor(Math.random() * count);
	}
	return next;
}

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
