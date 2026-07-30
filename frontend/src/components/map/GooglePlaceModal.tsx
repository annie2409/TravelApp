'use client';
import { useState, useEffect } from 'react';
import Modal from '@/components/ui/Modal';

interface Props {
  placeId?: string | null;
  locationName?: string | null;
  title: string;
  onClose: () => void;
}

interface PlaceDetails {
  name: string;
  rating?: number;
  userRatingsTotal?: number;
  priceLevel?: number;
  types?: string[];
  lat?: number;
  lng?: number;
  formattedAddress?: string;
  formattedPhoneNumber?: string;
  website?: string;
  url?: string; // Google Maps URL (directions)
  about?: string;
  photos?: string[];
  reviews?: google.maps.places.PlaceReview[];
  openingHours?: {
    isOpen: boolean;
    weekdayText?: string[];
  };
}

const placeDetailsCache = new Map<string, PlaceDetails>();

export default function GooglePlaceModal({ placeId, locationName, title, onClose }: Props) {
  const [details, setDetails] = useState<PlaceDetails | null>(null);
  const [ratingFilter, setRatingFilter] = useState<'All' | 5 | 4 | 3 | 2 | 1>('All');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (typeof window === 'undefined' || !window.google) {
      setError('Google Maps SDK is not loaded.');
      setLoading(false);
      return;
    }

    const fetchDetails = (id: string) => {
      try {
        if (placeDetailsCache.has(id)) {
          setDetails(placeDetailsCache.get(id)!);
          setLoading(false);
          return;
        }

        const service = new google.maps.places.PlacesService(document.createElement('div'));
        service.getDetails(
          {
            placeId: id,
            fields: [
              'name',
              'rating',
              'user_ratings_total',
              'price_level',
              'types',
              'geometry',
              'formatted_address',
              'formatted_phone_number',
              'website',
              'url',
              'editorial_summary',
              'photos',
              'reviews',
              'opening_hours',
            ],
          },
          (place, status) => {
            if (status === google.maps.places.PlacesServiceStatus.OK && place) {
              const photoUrls = place.photos
                ? place.photos.map((p) => p.getUrl({ maxWidth: 600, maxHeight: 400 }))
                : [];

              const detailsData: PlaceDetails = {
                name: place.name || title,
                rating: place.rating,
                userRatingsTotal: place.user_ratings_total,
                priceLevel: place.price_level,
                types: place.types,
                lat: place.geometry?.location?.lat(),
                lng: place.geometry?.location?.lng(),
                formattedAddress: place.formatted_address,
                formattedPhoneNumber: place.formatted_phone_number,
                website: place.website,
                url: place.url,
                about: (place as any).editorial_summary?.overview,
                photos: photoUrls,
                reviews: place.reviews,
                openingHours: place.opening_hours
                  ? {
                      isOpen: typeof place.opening_hours.isOpen === 'function' 
                        ? !!place.opening_hours.isOpen() 
                        : !!place.opening_hours.open_now,
                      weekdayText: place.opening_hours.weekday_text,
                    }
                  : undefined,
              };

              placeDetailsCache.set(id, detailsData);
              setDetails(detailsData);
              setLoading(false);
            } else {
              setError('Could not retrieve place details from Google.');
              setLoading(false);
            }
          }
        );
      } catch (e) {
        console.error(e);
        setError('An error occurred while loading details.');
        setLoading(false);
      }
    };

    const resolvePlaceIdAndFetch = () => {
      const query = locationName || title;
      if (!query) {
        setError('No location information provided.');
        setLoading(false);
        return;
      }

      try {
        const service = new google.maps.places.PlacesService(document.createElement('div'));
        service.findPlaceFromQuery(
          {
            query,
            fields: ['place_id'],
          },
          (results, status) => {
            if (status === google.maps.places.PlacesServiceStatus.OK && results && results[0]?.place_id) {
              fetchDetails(results[0].place_id);
            } else {
              setError('Could not find a matching place on Google Maps.');
              setLoading(false);
            }
          }
        );
      } catch (e) {
        console.error(e);
        setError('An error occurred while searching for the place.');
        setLoading(false);
      }
    };

    setLoading(true);
    setError('');
    if (placeId) {
      fetchDetails(placeId);
    } else {
      resolvePlaceIdAndFetch();
    }
  }, [placeId, locationName, title]);

  const renderStars = (rating: number) => {
    const fullStars = Math.floor(rating);
    const halfStar = rating % 1 >= 0.5;
    const emptyStars = 5 - fullStars - (halfStar ? 1 : 0);

    return (
      <div className="flex items-center text-amber-500 text-sm">
        {Array.from({ length: fullStars }).map((_, i) => <span key={`f-${i}`}>★</span>)}
        {halfStar && <span>½</span>}
        {Array.from({ length: emptyStars }).map((_, i) => <span key={`e-${i}`} className="text-gray-300">★</span>)}
      </div>
    );
  };

  const renderPriceLevel = (level?: number) => {
    if (level === undefined || level === null) return null;
    return (
      <span className="text-[10px] font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md" title={`Price level: ${level}`}>
        {'$'.repeat(level)}
      </span>
    );
  };

  const getFriendlyCategories = (types?: string[]) => {
    if (!types) return [];
    const ignoreList = ['point_of_interest', 'establishment', 'location', 'geocode'];
    return types
      .filter((t) => !ignoreList.includes(t))
      .map((t) => t.replace(/_/g, ' '))
      .map((t) => t.charAt(0).toUpperCase() + t.slice(1))
      .slice(0, 4);
  };

  const filteredReviews = details?.reviews
    ? details.reviews.filter((r) => {
        if (ratingFilter === 'All') return true;
        return r.rating && Math.round(r.rating) === ratingFilter;
      })
    : [];

  return (
    <Modal title="Google Place Information" onClose={onClose} width="max-w-xl">
      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 gap-3">
          <div className="w-8 h-8 border-2 border-sand-400 border-t-transparent rounded-full animate-spin" />
          <p className="text-xs text-[var(--text-muted)] animate-pulse">Fetching details from Google Maps...</p>
        </div>
      ) : error ? (
        <div className="py-12 text-center space-y-4">
          <div className="text-4xl">📍</div>
          <p className="text-sm font-semibold text-red-600">{error}</p>
          {locationName && (
            <p className="text-xs text-[var(--text-muted)]">
              Attempted search query: <span className="font-mono bg-[var(--bg-card)] px-1.5 py-0.5 rounded">{locationName}</span>
            </p>
          )}
          <div className="pt-4">
            <button onClick={onClose} className="btn-primary px-6">Close</button>
          </div>
        </div>
      ) : details ? (
        <div className="space-y-6 max-h-[75vh] overflow-y-auto pr-1">
          {/* Photos Header */}
          {details.photos && details.photos.length > 0 && (
            <div className="relative h-48 rounded-xl overflow-hidden bg-gray-100">
              <img
                src={details.photos[0]}
                alt={details.name}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
              <div className="absolute bottom-4 left-4 right-4 text-white">
                <h3 className="text-lg font-bold leading-tight">{details.name}</h3>
                {details.formattedAddress && (
                  <p className="text-xs text-white/90 truncate mt-0.5">{details.formattedAddress}</p>
                )}
              </div>
            </div>
          )}

          {/* Heading (if no photo header) */}
          {(!details.photos || details.photos.length === 0) && (
            <div>
              <h3 className="text-lg font-bold text-[#2c3a37]">{details.name}</h3>
              {details.formattedAddress && (
                <p className="text-xs text-[var(--text-muted)] mt-0.5">{details.formattedAddress}</p>
              )}
            </div>
          )}

          {/* Ratings & Categories */}
          <div className="space-y-3 py-3.5 border-t border-b border-[var(--border)]">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                {details.rating ? (
                  <>
                    <span className="text-lg font-extrabold text-[#2c3a37]">{details.rating}</span>
                    {renderStars(details.rating)}
                    <span className="text-xs text-[var(--text-muted)]">
                      ({details.userRatingsTotal?.toLocaleString()} reviews)
                    </span>
                  </>
                ) : (
                  <span className="text-xs text-[var(--text-muted)]">No Google ratings available</span>
                )}
              </div>
              {renderPriceLevel(details.priceLevel)}
            </div>

            {details.types && getFriendlyCategories(details.types).length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {getFriendlyCategories(details.types).map((cat, i) => (
                  <span
                    key={i}
                    className="text-[10px] font-bold text-[#4d6b64] bg-[#f0f4f3] border border-[#e2eae8] px-2.5 py-0.5 rounded-full"
                  >
                    🏷️ {cat}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Editorial Summary / About */}
          {details.about && (
            <div className="space-y-1.5">
              <h4 className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">About</h4>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{details.about}</p>
            </div>
          )}

          {/* Opening Hours */}
          {details.openingHours && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">Opening Hours</h4>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                  details.openingHours.isOpen 
                    ? 'bg-green-50 text-green-700 border border-green-200' 
                    : 'bg-red-50 text-red-700 border border-red-200'
                }`}>
                  {details.openingHours.isOpen ? 'Open Now' : 'Closed'}
                </span>
              </div>
              {details.openingHours.weekdayText && (
                <div className="bg-[var(--bg-card)] rounded-xl p-3 border border-[var(--border)] space-y-1 text-xs text-[var(--text-secondary)]">
                  {details.openingHours.weekdayText.map((day, i) => (
                    <div key={i} className="flex justify-between py-0.5 border-b border-[var(--border)]/30 last:border-0">
                      <span>{day.split(': ')[0]}</span>
                      <span className="font-medium text-[#2c3a37]">{day.split(': ')[1]}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Popular Times */}
          <div className="space-y-1.5">
            <h4 className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">Popular Times</h4>
            <p className="text-xs text-[var(--text-secondary)] italic leading-relaxed">
              ⏱️ Only available live inside the official Google Maps app or website. Use the navigation buttons below to view live busy times.
            </p>
          </div>

          {/* Contact Details */}
          {details.formattedPhoneNumber && (
            <div className="space-y-1.5">
              <h4 className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">Contact</h4>
              <p className="text-sm text-[var(--text-secondary)]">
                📞 <a href={`tel:${details.formattedPhoneNumber}`} className="hover:underline font-medium text-sand-500">{details.formattedPhoneNumber}</a>
              </p>
            </div>
          )}

          {/* Reviews */}
          {details.reviews && details.reviews.length > 0 && (
            <div className="space-y-4 pt-4 border-t border-[var(--border)]">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h4 className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">Google Reviews</h4>
                  <div className="flex items-center gap-2 mt-1">
                    {details.rating ? (
                      <>
                        <span className="text-sm font-extrabold text-[#2c3a37]">★ {details.rating}</span>
                        <span className="text-xs text-[var(--text-muted)]">
                          ({details.userRatingsTotal?.toLocaleString()} reviews)
                        </span>
                      </>
                    ) : (
                      <span className="text-xs text-[var(--text-muted)]">No Google ratings available</span>
                    )}
                  </div>
                </div>

                {details.url && (
                  <a
                    href={details.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold text-sand-500 border border-sand-400 hover:bg-sand-50 transition-all shadow-sm"
                  >
                    📖 Read All Google Reviews
                  </a>
                )}
              </div>

              {/* Filter Chips */}
              <div className="flex flex-wrap gap-1.5 pb-1">
                {(['All', 5, 4, 3, 2, 1] as const).map((filter) => (
                  <button
                    key={filter}
                    onClick={() => setRatingFilter(filter)}
                    className={`px-3.5 py-1 rounded-full text-xs font-bold transition-all border ${
                      ratingFilter === filter
                        ? 'bg-sand-500 text-white border-sand-500 shadow-sm'
                        : 'bg-white text-[var(--text-secondary)] border-[var(--border)] hover:border-[var(--border-light)]'
                    }`}
                  >
                    {filter === 'All' ? 'All' : `${filter}★`}
                  </button>
                ))}
              </div>

              {/* Reviews Scroll List */}
              <div className="max-h-[300px] overflow-y-auto pr-1 space-y-3 scrollbar-thin">
                {filteredReviews.length > 0 ? (
                  filteredReviews.map((r, i) => (
                    <div key={i} className="bg-[var(--bg-card)] border border-[var(--border)] rounded-xl p-3.5 space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          {r.profile_photo_url ? (
                            <img
                              src={r.profile_photo_url}
                              alt={r.author_name}
                              className="w-6 h-6 rounded-full object-cover"
                              referrerPolicy="no-referrer"
                            />
                          ) : (
                            <div className="w-6 h-6 rounded-full bg-sand-200 flex items-center justify-center text-[10px] font-bold">
                              {r.author_name.charAt(0)}
                            </div>
                          )}
                          <div>
                            <p className="text-xs font-bold text-[#2c3a37]">{r.author_name}</p>
                            <p className="text-[10px] text-[var(--text-muted)]">{r.relative_time_description}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-0.5">
                          {renderStars(r.rating || 0)}
                        </div>
                      </div>
                      <p className="text-xs text-[var(--text-secondary)] leading-relaxed italic">
                        &ldquo;{r.text}&rdquo;
                      </p>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-8 bg-[var(--bg-card)] border border-[var(--border)] rounded-xl">
                    <p className="text-xs text-[var(--text-muted)]">
                      No reviews of this rating are available from the Google Places API.
                    </p>
                  </div>
                )}
              </div>

              {/* Google Attribution */}
              <div className="text-right">
                <span className="text-[9px] text-[var(--text-muted)] tracking-wider">Reviews from Google</span>
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="pt-4 border-t border-[var(--border)] space-y-2">
            <h4 className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider mb-2">Actions</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {details.url && (
                <a
                  href={details.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-sand-500 hover:bg-sand-400 shadow-sm transition-all text-center"
                >
                  📍 Open in Google Maps
                </a>
              )}
              {details.lat && details.lng && (
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${details.lat},${details.lng}&destination_place_id=${placeId || ''}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-sand-500 hover:bg-sand-400 shadow-sm transition-all text-center"
                >
                  🧭 Start Navigation
                </a>
              )}
              {details.website && (
                <a
                  href={details.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold text-sand-500 border border-sand-400 hover:bg-sand-50 transition-all text-center"
                >
                  🌐 Visit Website
                </a>
              )}
              {details.formattedPhoneNumber && (
                <a
                  href={`tel:${details.formattedPhoneNumber}`}
                  className="flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold text-sand-500 border border-sand-400 hover:bg-sand-50 transition-all text-center"
                >
                  📞 Call Business
                </a>
              )}
            </div>
          </div>

          {/* Close button */}
          <div className="flex justify-end pt-3 border-t border-[var(--border)]">
            <button onClick={onClose} className="btn-secondary px-6">Close</button>
          </div>
        </div>
      ) : null}
    </Modal>
  );
}
