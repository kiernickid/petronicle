type Values = {
  name: string | null;
  species: string;
  breed: string | null;
  color: string | null;
  sex: string | null;
  birth_date: string | null;
  microchip: string | null;
};

/** Editable pet profile. Names match readPet() in app/actions.ts. */
export function PetFields({ pet, estimated }: { pet: Values; estimated: boolean }) {
  return (
    <div className="fields">
      <label>
        Name
        <input name="pet.name" defaultValue={pet.name ?? ""} />
      </label>
      <label>
        Species
        <select name="pet.species" defaultValue={pet.species === "dog" || pet.species === "cat" ? pet.species : ""}>
          <option value="">Choose</option>
          <option value="dog">Dog</option>
          <option value="cat">Cat</option>
        </select>
      </label>
      <label>
        Breed
        <input name="pet.breed" defaultValue={pet.breed ?? ""} />
      </label>
      <label>
        Color
        <input name="pet.color" defaultValue={pet.color ?? ""} />
      </label>
      <label>
        Sex
        <input name="pet.sex" defaultValue={pet.sex ?? ""} />
      </label>
      <label>
        {estimated ? "Birth date (estimated from age)" : "Birth date"}
        <input type="date" name="pet.birth_date" defaultValue={pet.birth_date ?? ""} />
      </label>
      <label>
        Microchip
        <input name="pet.microchip" defaultValue={pet.microchip ?? ""} />
      </label>
    </div>
  );
}
