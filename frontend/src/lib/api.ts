export {
  supabaseAuthApi as authApi,
  supabaseTripsApi as tripsApi,
  supabaseItineraryApi as itineraryApi,
  supabaseChatApi as chatApi,
  supabaseVotingApi as votingApi,
  supabaseNotificationsApi as notificationsApi,
  supabasePlacesApi as placesApi,
  supabasePlaceNotesApi as placeNotesApi,
  supabasePlaceListsApi as placeListsApi,
  tripListId,
  extractYoutube,
  fetchDayStopNotes,
  fetchMapsListImport,
} from './supabaseApi';

export function getApiErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}
