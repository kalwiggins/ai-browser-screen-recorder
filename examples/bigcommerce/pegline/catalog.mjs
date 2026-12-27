// The Pegline Garage Co. demo catalog: the one source of truth for what the
// tutorial store should contain. seed.mjs builds the store from this file.
//
// chapter:   the tutorial chapter in which
//            the item first appears in the store.
// onCamera:  made live in that chapter's recording. The seed skips it while
//            you're filling in that chapter, and only creates it as a stand-in
//            when you seed a later chapter on a store that doesn't have it
//            (a fresh store, a retake, or after a reset).
//
// Units: pounds and inches (set the store to these in chapter 2).

export const BRAND = { name: 'Pegline', chapter: 3, logo: 'logo.jpg' }; // seeded before chapter 4, which picks it

// Parents before children. path = names from the top level down.
export const CATEGORIES = [
  { path: ['Wall Storage'], chapter: 3, onCamera: true, image: 'cat-wall.jpg',
    description: 'Steel wall track, hooks and shelves that get everything off the floor.' },
  { path: ['Wall Storage', 'Wall Track'], chapter: 3, onCamera: true, image: 'cat-wall.jpg',
    description: 'The rail everything else hangs on. Screw it into the studs once and rearrange forever.' },
  { path: ['Wall Storage', 'Hooks and Accessories'], chapter: 3, image: 'cat-wall.jpg',
    description: 'Hooks, brackets and baskets for tools, cords, hoses and ladders.' },
  { path: ['Wall Storage', 'Shelves'], chapter: 4, onCamera: true, image: 'cat-wall.jpg', // made from the product form in chapter 4
    description: 'Shelves that hang on wall track or pegboard.' },
  { path: ['Ceiling Storage'], chapter: 3, onCamera: true, image: 'cat-ceiling.jpg',
    description: 'Overhead racks for the bins and seasonal gear you only need twice a year.' },
  { path: ['Bikes and Sports'], chapter: 3, onCamera: true, image: 'cat-bikes-sports.jpg',
    description: 'Hooks and mounts for bikes, kayaks, boards and balls.' },
  { path: ['Cabinets'], chapter: 3, onCamera: true, image: 'cat-cabinets.jpg',
    description: 'Lockable steel cabinets for paint, chemicals and tools.' },
];

// images: [file, alt text]. The first image is the thumbnail. Images arrive in
// chapter 5 (Product images); onCameraImages marks the product whose images
// are uploaded live in that chapter.
export const PRODUCTS = [
  {
    key: 'wall-kit', chapter: 4,
    name: 'Pegline Wall Kit', sku: 'PEG-WALLKIT', price: 249.0,
    weight: 38, width: 96, height: 8, depth: 6,
    categories: [['Wall Storage'], ['Wall Storage', 'Wall Track']],
    description: 'Two 8-foot steel wall tracks, eight hooks, a 24-inch shelf and a wire basket: everything you need to clear one garage wall in an afternoon. Powder-coated steel, 50 lb per hook, screws into the studs.',
    images: [['wall-kit-studio.jpg', 'Pegline Wall Kit with two steel wall tracks, hooks, a shelf and a basket'],
             ['wall-kit-installed.jpg', 'Pegline Wall Kit installed on a garage wall holding tools and bikes']],
  },
  {
    key: 'wall-track', chapter: 4,
    name: 'Steel Wall Track', sku: 'PEG-TRACK', price: 39.99,
    weight: 9, width: 96, height: 4, depth: 1.5,
    categories: [['Wall Storage', 'Wall Track']],
    description: 'Powder-coated steel rail that every Pegline hook, shelf and mount hangs on. Mounts to studs at 16 inch centers and holds up to 400 lb per 8 feet.',
    variants: { option: 'Length', values: [['4 ft', 'PEG-TRACK-4', 24.99, 5], ['8 ft', 'PEG-TRACK-8', 39.99, 9]] },
    images: [['wall-track-8ft-studio.jpg', 'Pegline 8 foot steel garage wall track'],
             ['wall-track-8ft-installed.jpg', 'Steel wall track holding a rake, a shovel and a hose in a garage']],
  },
  {
    key: 'hook-set', chapter: 4,
    name: 'Heavy-Duty Hook Set', sku: 'PEG-HOOKS', price: 34.99,
    weight: 4, width: 12, height: 10, depth: 4,
    categories: [['Wall Storage', 'Hooks and Accessories']],
    description: 'Twenty assorted steel hooks in three sizes for hand tools, cords, hoses and ladders. Fits Pegline wall track and standard quarter-inch pegboard.',
    images: [['hook-set-studio.jpg', 'Assorted steel pegboard hooks in three sizes'],
             ['hook-set-installed.jpg', 'Steel hooks holding hammers, wrenches and pliers above a workbench']],
  },
  {
    key: 'shelf-brackets', chapter: 4, onCamera: true, onCameraImages: true, // record.mjs's default: shows options
    name: 'Steel Shelf Brackets', sku: 'PEG-BRACKET', price: 19.99,
    weight: 3, width: 10, height: 8, depth: 2,
    categories: [['Wall Storage', 'Hooks and Accessories'], ['Wall Storage', 'Shelves']],
    description: 'A pair of steel brackets that turn any board into a shelf on Pegline wall track or pegboard. Each pair holds 60 lb.',
    variants: { option: 'Length', values: [['8 inch', 'PEG-BRACKET-08', 19.99, 2], ['10 inch', 'PEG-BRACKET-10', 21.99, 3], ['12 inch', 'PEG-BRACKET-12', 24.99, 3]] },
    images: [['shelf-brackets-studio.jpg', 'A pair of steel shelf brackets'],
             ['shelf-brackets-installed.jpg', 'Steel brackets holding a wood shelf of spray cans and bins on pegboard']],
  },
  {
    key: 'wall-shelf', chapter: 4,
    name: '48 Inch Steel Wall Shelf', sku: 'PEG-SHELF48', price: 89.0,
    weight: 14, width: 48, height: 4, depth: 16,
    categories: [['Wall Storage', 'Shelves']],
    description: 'A 48 by 16 inch steel shelf that hangs on Pegline wall track and moves wherever you need it. Holds 150 lb spread evenly.',
    images: [['wall-shelf-studio.jpg', '48 inch steel wall shelf with brackets'],
             ['wall-shelf-installed.jpg', 'Steel shelf on wall track holding car-care bottles and bins']],
  },
  {
    key: 'ceiling-rack', chapter: 4,
    name: 'Overhead Ceiling Rack', sku: 'PEG-CEILING', price: 189.0,
    weight: 52, width: 96, height: 6, depth: 48,
    categories: [['Ceiling Storage']],
    description: 'Steel wire-deck rack that hangs from the ceiling joists, with legs that adjust from 22 to 40 inches. Holds 600 lb above the car.',
    variants: { option: 'Size', values: [['4 x 4 ft', 'PEG-CEILING-44', 149.0, 34], ['4 x 8 ft', 'PEG-CEILING-48', 189.0, 52]] },
    images: [['ceiling-rack-studio.jpg', 'Overhead steel ceiling storage rack with adjustable legs'],
             ['ceiling-rack-installed.jpg', 'Ceiling rack holding storage bins above a parked car']],
  },
  {
    key: 'bike-hooks', chapter: 4,
    name: 'Bike Hooks, 4 Pack', sku: 'PEG-BIKE4', price: 29.99,
    weight: 3, width: 8, height: 8, depth: 4,
    categories: [['Bikes and Sports'], ['Wall Storage', 'Hooks and Accessories']],
    description: 'Four vinyl-coated steel hooks that hang bikes by the wheel without scratching the rim. Each holds 50 lb.',
    images: [['bike-hooks-4pack-studio.jpg', 'Four orange vinyl-coated bike hooks'],
             ['bike-hooks-4pack-installed.jpg', 'Four bikes hanging by their front wheels on wall hooks']],
  },
  {
    key: 'kayak-mount', chapter: 4,
    name: 'Padded Kayak Wall Mount', sku: 'PEG-KAYAK', price: 49.99,
    weight: 6, width: 24, height: 12, depth: 20,
    categories: [['Bikes and Sports']],
    description: 'Two padded steel arms that hold a kayak or paddleboard flat against the wall. Holds 100 lb and folds flat when empty.',
    images: [['kayak-mount-studio.jpg', 'Padded steel two-arm kayak wall mount'],
             ['kayak-mount-installed.jpg', 'Kayak stored on a padded wall mount in a garage']],
  },
  {
    key: 'tall-cabinet', chapter: 4,
    name: 'Tall Steel Cabinet', sku: 'PEG-CAB-TALL', price: 449.0,
    weight: 120, width: 36, height: 72, depth: 18,
    categories: [['Cabinets']],
    description: 'A 72 inch two-door steel cabinet with four adjustable shelves and a keyed lock for paint, chemicals and power tools.',
    images: [['tall-cabinet-studio.jpg', 'Tall two-door charcoal steel garage cabinet with orange handles'],
             ['tall-cabinet-installed.jpg', 'Tall steel cabinet open to show paint cans and tool cases']],
  },
  {
    key: 'wall-cabinet', chapter: 4,
    name: '36 Inch Wall Cabinet', sku: 'PEG-CAB-WALL', price: 229.0,
    weight: 48, width: 36, height: 30, depth: 12,
    categories: [['Cabinets']],
    description: 'A 36 inch two-door steel cabinet that hangs on the wall above your bench, with one adjustable shelf.',
    images: [['wall-cabinet-studio.jpg', '36 inch wall-mounted steel cabinet with two doors'],
             ['wall-cabinet-installed.jpg', 'Steel wall cabinet mounted above a wooden workbench']],
  },
];

export const IMAGES_CHAPTER = 5;
