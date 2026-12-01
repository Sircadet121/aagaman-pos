/**
 * Staff briefing notes, keyed by menu item id (slug of the name).
 * DEMO CONTENT: written from the public menu descriptions. Spice levels and
 * allergens are deliberately NOT filled in — the kitchen must confirm them.
 */
export type StaffInfo = {
  say: string; // plain explanation staff can repeat to guests
  pronounce?: string;
  pairs: string[];
  note?: string;
};

export const STAFF_INFO: Record<string, StaffInfo> = {
  'feed-me': {
    say: 'A shared tasting menu, so the table tries a bit of everything: two street snacks, a momo, a grill and a main, with dal, saffron rice, raita and garlic naan.',
    pairs: ['Mango lassi', 'Add a dessert'],
    note: 'Minimum 2 guests. Priced per person — whole table usually orders it.',
  },
  'signature-feed-me': {
    say: 'The bigger tasting menu: two of each course, with prawns added to the grill options.',
    pairs: ['Cocktails', 'Chocolate Samosa to finish'],
    note: 'Per person. Groups of 8+ talk to the manager.',
  },
  'machli-rani': {
    say: 'Crispy shallow-fried rockling (a mild white fish) with curry leaf and mint sauce.',
    pronounce: 'MUCH-lee RAH-nee',
    pairs: ['Garden Salad', 'Coconut Rice'],
  },
  'kolkata-fried-chicken': {
    say: 'Indian-style fried chicken, double-fried and glazed with mustard (kasundi), honey, garlic and lime.',
    pronounce: 'kohl-KAH-tah',
    pairs: ['Raita', 'A cold beer'],
  },
  'ram-ke-kachori': {
    say: 'Crispy puffed pastry filled with spiced potato and chickpea, topped with three chutneys — a street-food favourite.',
    pronounce: 'RAHM keh kuh-CHOR-ee',
    pairs: ['Pani Puri', 'Masala chai'],
  },
  'jhol-momos-8-pcs': {
    say: 'Nepalese dumplings served in a warm roasted-tomato broth — like dumpling soup.',
    pronounce: 'JHOLE MO-mos',
    pairs: ['Chilli Momos for the table'],
    note: 'Ask: vegetarian or chicken?',
  },
  'chilli-momos-8-pcs': {
    say: 'Nepalese dumplings tossed in a tangy house chilli sauce.',
    pronounce: 'MO-mos',
    pairs: ['Chow Mein', 'Raita to cool down'],
    note: 'Ask: vegetarian or chicken?',
  },
  'chow-mein': {
    say: 'Nepalese-style stir-fried noodles with vegetables in a smoky soy-chilli glaze.',
    pairs: ['Chilli Momos', 'Gurkhali Chilli Chicken'],
    note: 'Ask: vegetarian or chicken?',
  },
  'classic-momos-8-pcs': {
    say: 'Our signature steamed Nepalese dumplings with a smoky tomato-sesame dipping sauce (achar). Great first-timer pick.',
    pronounce: 'MO-mos',
    pairs: ['Jhol Momos to compare', 'Chatpate'],
    note: 'Ask: vegetarian or chicken?',
  },
  'chatpate-gilo': {
    say: 'A tangy, crunchy Nepalese street snack of puffed rice mixed with potato, onion, peas and chilli.',
    pronounce: 'chat-PAH-tay',
    pairs: ['Classic Momos', 'Cold drink'],
  },
  'onion-bhaji': {
    say: 'Crispy onion fritters in a chickpea-flour batter.',
    pronounce: 'BAH-jee',
    pairs: ['Mango Chutney', 'Papadums'],
  },
  'pani-puri': {
    say: 'Little crispy shells you fill with potato and chickpea and tangy tamarind-mint water, then eat in one bite.',
    pronounce: 'PAH-nee POO-ree',
    pairs: ['Ram Ke Kachori'],
    note: 'Show guests how: crack the top, fill, eat whole.',
  },
  'king-s-platter-8-pcs': {
    say: 'A grill board for sharing: chicken tikka, creamy malai tikka, lamb seekh kebab and lamb chops.',
    pairs: ['Garlic Naan', 'Raita'],
  },
  'lamb-chops-3-pcs': {
    say: 'Lamb chops marinated in yoghurt and spices, charred in the tandoor (clay oven).',
    pairs: ['Garden Salad', 'Jeera Pyaaz Rice'],
  },
  'tawa-prawns-6-pcs': {
    say: 'Australian prawns cooked on a hot plate (tawa) in spiced butter, garlic and onion masala.',
    pronounce: 'TAH-wah',
    pairs: ['Garlic Naan', 'Coconut Rice'],
  },
  'malai-tikka-4-pcs': {
    say: 'Very mild, creamy chicken pieces marinated with cream, cheese and roasted garlic, cooked in the tandoor.',
    pronounce: 'mah-LAI TICK-ah',
    pairs: ['Butter Naan'],
    note: 'Good for guests who want something mild.',
  },
  'chicken-tikka-4-pcs': {
    say: 'Classic boneless chicken marinated in yoghurt and spices, charred in the tandoor.',
    pairs: ['Raita', 'Garlic Naan'],
  },
  'paneer-tikka-4-pcs': {
    say: 'Indian cottage cheese (paneer) in a fiery spice paste, flame-charred. The vegetarian grill pick.',
    pronounce: 'puh-NEER',
    pairs: ['Raita', 'Garlic Naan'],
  },
  'seekh-kebab-4-pcs': {
    say: 'Spiced lamb mince shaped on skewers and flame-grilled.',
    pronounce: 'SEEK keh-BAB',
    pairs: ['Raita', 'Garden Salad'],
  },
  'tandoori-mushroom-4-pcs': {
    say: 'Mushrooms marinated in spiced yoghurt and charred in the tandoor.',
    pairs: ['Paneer Tikka', 'Garlic Naan'],
  },
  'himalayan-goat-curry': {
    say: 'Slow-cooked goat on the bone with Nepalese spices — a proper home-style Nepali curry.',
    pairs: ['Basmati Rice', 'Mixed Pickle'],
    note: 'Contains bones — mention to guests.',
  },
  'khukri-chicken-masala': {
    say: 'Tandoor chicken in a tangy tomato-onion cream sauce, finished with Khukri rum from Nepal.',
    pronounce: 'KOOK-ree',
    pairs: ['Garlic Naan', 'Saffron Rice'],
    note: 'Contains alcohol (rum).',
  },
  'malabar-prawns': {
    say: 'Australian prawns in a South Indian coconut curry with curry leaves.',
    pronounce: 'MAL-uh-bar',
    pairs: ['Coconut Rice'],
  },
  'gulmaly-lamb': {
    say: 'Lamb with potato and spinach in Nepalese spices, finished with cashew.',
    pronounce: 'gool-MAH-lee',
    pairs: ['Garlic Naan', 'Basmati Rice'],
  },
  'gurkhali-chilli-chicken': {
    say: 'Wok-tossed chicken thigh with capsicum, cashew and sweet chilli — Indo-Nepali street style.',
    pronounce: 'gur-KAH-lee',
    pairs: ['Chow Mein', 'Basmati Rice'],
  },
  'dal-makhani': {
    say: 'Rich, creamy black lentils and kidney beans slow-cooked with butter and cream.',
    pronounce: 'dahl muh-KAH-nee',
    pairs: ['Butter Naan', 'Jeera Pyaaz Rice'],
  },
  'butter-chicken': {
    say: 'Our most popular dish: tandoor chicken in a mild, creamy tomato sauce with almond and cashew.',
    pairs: ['Garlic Naan', 'Saffron Rice'],
    note: 'Safe pick for kids and first-timers.',
  },
  'rogan-josh': {
    say: 'A Kashmiri curry with chilli and whole spices — rich and aromatic rather than very hot.',
    pronounce: 'ROH-gun JOSH',
    pairs: ['Basmati Rice', 'Garlic Naan'],
    note: 'Ask: chicken, beef or lamb?',
  },
  'goan-vindaloo': {
    say: 'A tangy curry from Goa with vinegar, Kashmiri chilli and coconut. Usually one of the hotter curries.',
    pronounce: 'vin-dah-LOO',
    pairs: ['Raita', 'Basmati Rice'],
    note: 'Ask: chicken, beef or lamb? Confirm heat with kitchen.',
  },
  'chettinad-madras': {
    say: 'A South Indian curry with curry leaves, mustard seeds and coconut cream.',
    pronounce: 'chet-tee-NAAD',
    pairs: ['Coconut Rice'],
    note: 'Ask: chicken, beef or lamb?',
  },
  'saag-wala': {
    say: 'Meat slow-cooked in a garlicky spinach and cream curry.',
    pronounce: 'SAHG WAH-lah',
    pairs: ['Garlic Naan'],
    note: 'Ask: chicken, beef or lamb?',
  },
  'chicken-tikka-masala': {
    say: 'Tandoor chicken in a tangy tomato, onion and capsicum sauce — a little sharper than butter chicken.',
    pairs: ['Cheese and Garlic Naan'],
  },
  'chatpati-machli': {
    say: 'Rockling fish in a tangy coastal tomato and capsicum curry.',
    pronounce: 'chat-PAH-tee MUCH-lee',
    pairs: ['Coconut Rice'],
  },
  'vegan-butter-chicken': {
    say: 'A plant-based butter chicken: soy pieces in a vegan tomato-almond cream sauce.',
    pairs: ['Basmati Rice', 'Garden Salad'],
    note: 'Check naan is suitable before recommending to vegans.',
  },
  'soy-madras-masala': {
    say: 'Soy pieces in a vegan Madras sauce with curry leaves and coconut cream.',
    pairs: ['Coconut Rice'],
  },
  'kadhai-paneer': {
    say: 'Paneer (Indian cottage cheese) with capsicum and onion in a spiced tomato masala.',
    pronounce: 'KUH-dai puh-NEER',
    pairs: ['Garlic Naan'],
  },
  'malai-kofta': {
    say: 'Soft paneer and potato dumplings in a creamy cashew sauce.',
    pronounce: 'mah-LAI KOF-tah',
    pairs: ['Saffron Rice', 'Butter Naan'],
  },
  'palak-paneer': {
    say: 'Paneer in a smooth spinach purée with garlic and cream.',
    pronounce: 'PAH-luck puh-NEER',
    pairs: ['Garlic Naan', 'Jeera Pyaaz Rice'],
  },
  'shahi-paneer': {
    say: 'Paneer in a rich, mild onion and cashew gravy — "shahi" means royal.',
    pronounce: 'SHAH-hee',
    pairs: ['Butter Naan'],
  },
  'eggplant-masala': {
    say: 'Eggplant and potato in a tomato-onion masala.',
    pairs: ['Basmati Rice', 'Tandoori Roti'],
  },
  'jhane-ko-dal': {
    say: 'Nepalese everyday yellow lentils tempered with mustard seed, curry leaf and chilli.',
    pronounce: 'JHAH-nay ko DAHL',
    pairs: ['Basmati Rice', 'Himalayan Goat Curry'],
  },
  'basmati-rice': { say: 'Plain steamed basmati rice.', pairs: ['Any curry'] },
  'saffron-rice': { say: 'Basmati simmered with saffron — fragrant and golden.', pairs: ['Butter Chicken'] },
  'jeera-pyaaz-rice': {
    say: 'Basmati with cumin and shallots.',
    pronounce: 'JEE-rah pee-YAHZ',
    pairs: ['Dal Makhani'],
  },
  'coconut-rice': { say: 'Coconut-cream rice with mustard seed and curry leaf.', pairs: ['Malabar Prawns', 'Madras'] },
  biryani: {
    say: 'Fragrant spiced rice cooked with meat or vegetables — a full meal on its own.',
    pronounce: 'bir-YAH-nee',
    pairs: ['Raita'],
    note: 'Ask: vegetarian, chicken, beef or lamb?',
  },
  'butter-naan': { say: 'Soft tandoor-baked bread brushed with butter.', pronounce: 'NAHN', pairs: ['Any curry'] },
  'garlic-naan': { say: 'Tandoor bread with garlic — our most ordered bread.', pairs: ['Any curry'] },
  'tandoori-roti': { say: 'Thin wholemeal flatbread from the tandoor, lighter than naan.', pairs: ['Dal'] },
  'aloo-paratha': {
    say: 'Crispy flatbread stuffed with spiced potato.',
    pronounce: 'AH-loo puh-RAH-tah',
    pairs: ['Raita', 'Mixed Pickle'],
  },
  'cheese-and-garlic-naan': { say: 'Naan stuffed with melted mozzarella, garlic and herbs.', pairs: ['Butter Chicken'] },
  'keema-naan': { say: 'Naan stuffed with mildly spiced lamb mince.', pronounce: 'KEE-mah', pairs: ['Dal Makhani'] },
  'garden-salad': { say: 'Fresh cucumber, tomato and onion with lemon and spice.', pairs: ['Grills'] },
  raita: {
    say: 'Cool yoghurt with cucumber, carrot and roasted cumin — great for balancing spicy dishes.',
    pronounce: 'RYE-tah',
    pairs: ['Vindaloo', 'Biryani'],
  },
  'mixed-pickle-mango-chutney': { say: 'Spicy Indian pickle or sweet mango chutney on the side.', pairs: ['Papadums'] },
  papadums: { say: 'Thin, crisp lentil wafers to snack on.', pronounce: 'PAP-uh-dums', pairs: ['Mango Chutney'] },
  'chocolate-samosa': {
    say: 'Our signature dessert: crisp samosa pastry filled with melted dark chocolate, with fresh cream.',
    pairs: ['Coffee or chai'],
  },
  'ras-malai': {
    say: 'Soft milk-sponge discs in a saffron and cardamom cream, topped with pistachio.',
    pronounce: 'RAHS mah-LAI',
    pairs: ['Masala chai'],
  },
  'gulab-jamun-with-ice-cream': {
    say: 'Warm sweet milk dumplings in syrup, served with ice cream.',
    pronounce: 'goo-LAHB JAH-mun',
    pairs: ['Coffee'],
  },
  'pista-kulfi': {
    say: 'Traditional Indian pistachio ice cream with cardamom — denser than normal ice cream.',
    pronounce: 'PIS-tah KOOL-fee',
    pairs: ['Chocolate Samosa to share'],
  },
  // Drinks — SAMPLE list for the demo; replace with Aagaman's real drinks
  'mango-lassi': { say: 'Cold sweet yoghurt drink with mango — great with spicy dishes.', pronounce: 'MAN-go LUSS-ee', pairs: ['Goan Vindaloo', 'Chilli Momos (8 pcs)'] },
  'masala-chiya': { say: 'Nepali milk tea brewed with ginger, cardamom and cloves.', pronounce: 'mah-SAH-lah CHEE-yah', pairs: ['Gulab Jamun with Ice Cream'] },
  'soft-drink': { say: 'Coke, Coke No Sugar, Sprite or Fanta — ask which one.', pairs: [] },
  'sparkling-water': { say: '750 ml bottle for the table.', pairs: [] },
  'everest-beer': { say: 'Crisp Nepali lager — check ID if the guest looks under 25.', pairs: ['Jhol Momos (8 pcs)', 'Lamb Chops (3 pcs)'] },
  'house-wine-glass': { say: 'Red or white by the glass — ask which. Check ID if under 25.', pairs: ['Butter Chicken', 'Rogan Josh'] },
};
