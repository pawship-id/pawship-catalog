import { cldUrl } from "@/lib/helpers/storefront";
import { cn } from "@/lib/utils";

/** Pet photo, or a dog / cat emoji on blush when there is no photo yet. */
export default function PetAvatar({
  pet,
  size = 56,
  className,
}: {
  pet: { name: string; species: "dog" | "cat"; photo?: { url: string } };
  size?: number;
  className?: string;
}) {
  if (pet.photo?.url) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={cldUrl(pet.photo.url, size * 2, { square: true })}
        alt={pet.name}
        width={size}
        height={size}
        className={cn("shrink-0 rounded-full object-cover", className)}
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <span
      aria-label={pet.name}
      className={cn("grid shrink-0 place-items-center rounded-full bg-blush", className)}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.48) }}
    >
      {pet.species === "cat" ? "🐱" : "🐶"}
    </span>
  );
}
