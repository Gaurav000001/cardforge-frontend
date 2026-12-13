export type ClassValue =
  | string
  | number
  | null
  | undefined
  | false
  | ClassValue[];

export function cn(...values: ClassValue[]): string {
  const classes: string[] = [];

  const add = (value: ClassValue) => {
    if (!value && value !== 0) {
      return;
    }

    if (Array.isArray(value)) {
      value.forEach(add);
      return;
    }

    classes.push(String(value));
  };

  values.forEach(add);

  return classes.join(" ");
}
