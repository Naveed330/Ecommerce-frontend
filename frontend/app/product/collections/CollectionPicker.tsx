"use client";

import Link from "next/link";
import { FiCheck, FiLayers } from "react-icons/fi";
import { useCollections } from "./collectionsApi";
import "./collections.css";

interface CollectionPickerProps {
  /** Selected collection ids. */
  value: string[];
  onChange: (ids: string[]) => void;
  disabled?: boolean;
}

// Toggle chips for assigning a product to collections (New Arrival, Recommended, Packages…).
export default function CollectionPicker({ value, onChange, disabled }: CollectionPickerProps) {
  const { collections, loading, error } = useCollections();

  if (loading) return <p className="collection-picker-note">Loading collections…</p>;
  if (error) return <p className="collection-picker-note is-error">Could not load collections.</p>;
  if (!collections.length) {
    return (
      <p className="collection-picker-note">
        No collections yet. <Link href="/product/collections">Create New Arrival, Recommended &amp; Packages</Link>
      </p>
    );
  }

  const toggle = (id: string) => onChange(value.includes(id) ? value.filter((entry) => entry !== id) : [...value, id]);

  return (
    <div className="collection-picker" role="group" aria-label="Collections">
      {collections.map((collection) => {
        const selected = value.includes(collection._id);
        return (
          <button
            key={collection._id}
            type="button"
            className={`collection-chip${selected ? " is-selected" : ""}${collection.isActive ? "" : " is-inactive"}`}
            aria-pressed={selected}
            disabled={disabled}
            onClick={() => toggle(collection._id)}
            title={collection.isActive ? `Key: ${collection.key}` : `${collection.key} (hidden from the store)`}
          >
            {selected ? <FiCheck size={13} aria-hidden="true" /> : <FiLayers size={13} aria-hidden="true" />}
            {collection.name}
          </button>
        );
      })}
    </div>
  );
}
