'use client';

import { useEffect, useRef, useState, type ChangeEvent } from 'react';

type Coordinates = { latitude: number; longitude: number };
type PlaceResult = {
  formatted_address?: string;
  geometry?: { location?: { lat: () => number; lng: () => number } };
};
type AutocompleteInstance = {
  addListener: (eventName: 'place_changed', listener: () => void) => { remove?: () => void };
  getPlace: () => PlaceResult;
};
type GoogleWithPlaces = {
  maps?: {
    places?: {
      Autocomplete: new (input: HTMLInputElement, options: { fields: string[]; types: string[] }) => AutocompleteInstance;
    };
  };
};

const mapsApiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY
  ?? process.env.NEXT_PUBLIC_MAPS_API_KEY
  ?? process.env.NEXT_PUBLIC_FIREBASE_API_KEY
  ?? '';
const scriptId = 'swiftora-google-maps-script';

function googleWithPlaces() {
  return (window as Window & { google?: GoogleWithPlaces }).google;
}

export function AddressSearch({
  label,
  name,
  value,
  placeholder,
  required,
  onChange,
  onSelect,
}: {
  label: string;
  name: string;
  value: string;
  placeholder?: string;
  required?: boolean;
  onChange: (value: string) => void;
  onSelect: (value: Coordinates | null) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const autocompleteRef = useRef<AutocompleteInstance | null>(null);
  const [placesReady, setPlacesReady] = useState(false);

  useEffect(() => {
    if (!mapsApiKey) return;
    const existing = document.getElementById(scriptId) as HTMLScriptElement | null;
    const script = existing ?? document.createElement('script');
    const setup = () => {
      const places = googleWithPlaces()?.maps?.places;
      if (!places || !inputRef.current || autocompleteRef.current) return;
      const autocomplete = new places.Autocomplete(inputRef.current, {
        fields: ['formatted_address', 'geometry'],
        types: ['address'],
      });
      autocompleteRef.current = autocomplete;
      autocomplete.addListener('place_changed', () => {
        const place = autocomplete.getPlace();
        const location = place.geometry?.location;
        const coordinates = location
          ? { latitude: location.lat(), longitude: location.lng() }
          : null;
        if (place.formatted_address) onChange(place.formatted_address);
        onSelect(coordinates);
      });
      setPlacesReady(true);
    };

    if (googleWithPlaces()?.maps?.places) {
      setup();
      return;
    }
    if (existing && !existing.src.includes('libraries=places')) {
      existing.src += `${existing.src.includes('?') ? '&' : '?'}libraries=places`;
    }
    const onLoad = () => setup();
    const onError = () => setPlacesReady(false);
    script.addEventListener('load', onLoad);
    script.addEventListener('error', onError);
    if (!existing) {
      script.id = scriptId;
      script.async = true;
      script.defer = true;
      script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(mapsApiKey)}&v=weekly&libraries=places`;
      document.head.appendChild(script);
    }
    return () => {
      script.removeEventListener('load', onLoad);
      script.removeEventListener('error', onError);
    };
  }, [onChange, onSelect]);

  useEffect(() => () => {
    autocompleteRef.current = null;
  }, []);

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    onChange(event.target.value);
    onSelect(null);
  };

  return (
    <div className="input-field address-search-field">
      <label htmlFor={name}>{label}</label>
      <input
        ref={inputRef}
        id={name}
        name={name}
        value={value}
        onChange={handleChange}
        placeholder={placeholder}
        required={required}
        autoComplete="street-address"
        aria-describedby={`${name}-hint`}
      />
      <small id={`${name}-hint`} className="address-search-hint">
        {placesReady ? 'Search and select a map result for accurate routing.' : 'Enter a full address; map search is available when Google Maps is configured.'}
      </small>
    </div>
  );
}
