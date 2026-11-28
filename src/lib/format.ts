const LIGHT: Record<string, string> = {
  low: "Low",
  medium: "Medium",
  bright_indirect: "Bright indirect",
  partial_shade: "Partial shade",
  full_sun: "Full sun",
};

const CARE: Record<string, string> = {
  easy: "Easy",
  moderate: "Moderate",
  challenging: "Challenging",
};

const WATER: Record<string, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
};

const HUMIDITY: Record<string, string> = {
  low: "Low",
  average: "Average",
  high: "High",
};

const SIZE: Record<string, string> = {
  small: "Small",
  medium: "Medium",
  large: "Large",
};

const TOX: Record<string, string> = {
  toxic: "Toxic",
  non_toxic: "Non-toxic",
};

export function label(map: Record<string, string>, value: string | null | undefined): string {
  if (!value) return "Unknown";
  return map[value] ?? value;
}

export const lightLabel = (value: string) => label(LIGHT, value);
export const careLabel = (value: string | null | undefined) => label(CARE, value);
export const waterLabel = (value: string | null | undefined) => label(WATER, value);
export const humidityLabel = (value: string | null | undefined) => label(HUMIDITY, value);
export const sizeLabel = (value: string | null | undefined) => label(SIZE, value);
export const toxLabel = (value: string | null | undefined) => label(TOX, value);

export const SOURCE_LABELS: Record<string, string> = {
  common_name: "Common name",
  other_common_names: "Other common names",
  scientific_name: "Scientific name",
  family: "Family",
  care_level: "Care level",
  light: "Light",
  water_cadence: "Water",
  humidity: "Humidity",
  mature_size: "Size",
  indoor_outdoor: "Indoor or outdoor",
  pet_safety: "Pet safety",
  water_need: "Water need",
  human_safety: "Human safety",
  space_class: "Space",
  water_interval_days: "Water interval",
};
