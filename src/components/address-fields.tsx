import { useCountries, useStates } from "@/lib/queries";
import type { AddressInput } from "@/types/api";
import { Field, Input, Select } from "./ui/field";

export function AddressFields({
  value,
  onChange,
  disabled,
}: {
  value: AddressInput;
  onChange: (value: AddressInput) => void;
  disabled?: boolean;
}) {
  const countries = useCountries();
  const states = useStates(value.countryId);

  const update = (patch: Partial<AddressInput>) =>
    onChange({ ...value, ...patch });

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Address line" className="sm:col-span-2">
        <Input
          value={value.addressLine1 ?? ""}
          onChange={(event) => update({ addressLine1: event.target.value })}
          placeholder="Street, building, unit"
          disabled={disabled}
        />
      </Field>

      <Field label="City / locality">
        <Input
          value={value.city ?? ""}
          onChange={(event) => update({ city: event.target.value })}
          disabled={disabled}
        />
      </Field>

      <Field label="Area / district">
        <Input
          value={value.locality ?? ""}
          onChange={(event) => update({ locality: event.target.value })}
          disabled={disabled}
        />
      </Field>

      <Field label="Country">
        <Select
          value={value.countryId ?? ""}
          onChange={(event) => {
            const countryId = event.target.value
              ? Number(event.target.value)
              : undefined;

            update({ countryId, stateId: undefined });
          }}
          disabled={disabled || countries.isLoading}
        >
          <option value="">Select a country</option>
          {countries.data?.map((country) => (
            <option key={country.id} value={country.id}>
              {country.name}
            </option>
          ))}
        </Select>
      </Field>

      <Field label="State / province">
        <Select
          value={value.stateId ?? ""}
          onChange={(event) =>
            update({
              stateId: event.target.value
                ? Number(event.target.value)
                : undefined,
            })
          }
          disabled={disabled || !value.countryId || states.isLoading}
        >
          <option value="">Select a state</option>
          {states.data?.map((state) => (
            <option key={state.id} value={state.id}>
              {state.name}
            </option>
          ))}
        </Select>
      </Field>

      <Field label="Postal code">
        <Input
          value={value.postalCode ?? ""}
          onChange={(event) => update({ postalCode: event.target.value })}
          disabled={disabled}
        />
      </Field>
    </div>
  );
}
