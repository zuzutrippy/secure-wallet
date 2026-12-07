// src/lib/data/addressFormats.ts

export interface AddressField {
	key: 'city' | 'state' | 'postalCode';
	label: string;
	placeholder: string;
	required: boolean;
	width: 'full' | 'half';
}

export interface AddressFormat {
	streetLabel: string;
	streetPlaceholder: string;
	fields: AddressField[];
}

const FORMATS: Record<string, AddressFormat> = {
	us: {
		streetLabel: 'Street Address',
		streetPlaceholder: '123 Main Street, Apt 4B',
		fields: [
			{ key: 'city', label: 'City', placeholder: 'New York', required: true, width: 'full' },
			{ key: 'state', label: 'State / Province', placeholder: 'NY', required: true, width: 'half' },
			{ key: 'postalCode', label: 'ZIP / Postal Code', placeholder: '10001', required: true, width: 'half' }
		]
	},
	uk: {
		streetLabel: 'Street Address',
		streetPlaceholder: '10 Downing Street',
		fields: [
			{ key: 'city', label: 'City / Town', placeholder: 'London', required: true, width: 'full' },
			{ key: 'state', label: 'County', placeholder: 'Greater London', required: false, width: 'half' },
			{ key: 'postalCode', label: 'Postcode', placeholder: 'SW1A 2AA', required: true, width: 'half' }
		]
	},
	dach: {
		streetLabel: 'Straße / Street',
		streetPlaceholder: 'Musterstraße 1',
		fields: [
			{ key: 'postalCode', label: 'PLZ / Postal Code', placeholder: '10115', required: true, width: 'half' },
			{ key: 'city', label: 'Stadt / City', placeholder: 'Berlin', required: true, width: 'half' }
		]
	},
	eu: {
		streetLabel: 'Street Address',
		streetPlaceholder: '15 Rue de la Paix',
		fields: [
			{ key: 'postalCode', label: 'Postal Code', placeholder: '75002', required: true, width: 'half' },
			{ key: 'city', label: 'City', placeholder: 'Paris', required: true, width: 'half' }
		]
	},
	nordic: {
		streetLabel: 'Street Address',
		streetPlaceholder: 'Storgatan 12',
		fields: [
			{ key: 'postalCode', label: 'Postal Code', placeholder: '111 22', required: true, width: 'half' },
			{ key: 'city', label: 'City', placeholder: 'Stockholm', required: true, width: 'half' }
		]
	},
	eastEu: {
		streetLabel: 'Street Address',
		streetPlaceholder: 'ul. Marszałkowska 1',
		fields: [
			{ key: 'postalCode', label: 'Postal Code', placeholder: '00-001', required: true, width: 'half' },
			{ key: 'city', label: 'City', placeholder: 'Warsaw', required: true, width: 'half' }
		]
	},
	au: {
		streetLabel: 'Street Address',
		streetPlaceholder: '42 Wallaby Lane',
		fields: [
			{ key: 'city', label: 'City / Suburb', placeholder: 'Sydney', required: true, width: 'full' },
			{ key: 'state', label: 'State / Territory', placeholder: 'NSW', required: true, width: 'half' },
			{ key: 'postalCode', label: 'Postcode', placeholder: '2000', required: true, width: 'half' }
		]
	},
	jp: {
		streetLabel: 'Street / Building',
		streetPlaceholder: '1-1-1 Chiyoda',
		fields: [
			{ key: 'state', label: 'Prefecture', placeholder: 'Tokyo', required: true, width: 'half' },
			{ key: 'city', label: 'City / Ward', placeholder: 'Chiyoda-ku', required: true, width: 'half' },
			{ key: 'postalCode', label: 'Postal Code', placeholder: '100-0001', required: true, width: 'half' }
		]
	},
	cityState: {
		streetLabel: 'Street Address',
		streetPlaceholder: '1 Raffles Place',
		fields: [
			{ key: 'city', label: 'City / District', placeholder: 'Downtown', required: true, width: 'half' },
			{ key: 'postalCode', label: 'Postal Code', placeholder: '048616', required: true, width: 'half' }
		]
	},
	other: {
		streetLabel: 'Street Address',
		streetPlaceholder: 'Street address',
		fields: [
			{ key: 'city', label: 'City', placeholder: 'City', required: true, width: 'full' },
			{ key: 'state', label: 'Region / Province', placeholder: 'Region', required: false, width: 'half' },
			{ key: 'postalCode', label: 'Postal Code', placeholder: 'Postal code', required: false, width: 'half' }
		]
	}
};

const NATIONALITY_FORMAT_MAP: Record<string, string> = {
	Canada: 'us',
	'United Kingdom': 'uk',
	Ireland: 'uk',
	Germany: 'dach',
	Austria: 'dach',
	Switzerland: 'dach',
	France: 'eu',
	Belgium: 'eu',
	Luxembourg: 'eu',
	Netherlands: 'eu',
	Spain: 'eu',
	Portugal: 'eu',
	Italy: 'eu',
	Greece: 'eu',
	Malta: 'eu',
	Cyprus: 'eu',
	Sweden: 'nordic',
	Denmark: 'nordic',
	Norway: 'nordic',
	Finland: 'nordic',
	Iceland: 'nordic',
	Poland: 'eastEu',
	'Czech Republic': 'eastEu',
	Estonia: 'eastEu',
	Lithuania: 'eastEu',
	Slovenia: 'eastEu',
	Australia: 'au',
	'New Zealand': 'au',
	Japan: 'jp',
	Singapore: 'cityState',
	'United Arab Emirates': 'cityState',
	Israel: 'cityState'
};

export function getAddressFormat(nationality: string): AddressFormat {
	const formatKey = NATIONALITY_FORMAT_MAP[nationality] ?? 'other';
	return FORMATS[formatKey];
}

export function buildAddressString(
	street: string,
	city: string,
	state: string,
	postalCode: string
): string {
	return [street, city, state, postalCode]
		.map((s) => s.trim())
		.filter(Boolean)
		.join(', ');
}
