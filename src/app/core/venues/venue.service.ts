import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { API_CONFIG } from '../http/api-config';
import { BulkFacilityImpact, FacilityDefinition, PaginatedVenues, Venue, VenueActivity, VenueAssociation, VenueContact, VenueDependencies, VenueFacility, VenueHireRate, VenueLayoutCapacity, VenuePhoto, VenueSpace, VenueSpaceFacility, VenueSpaceHireRate, VenueSpaceLayoutCapacity, VenueDirectoryQuery, VenueDuplicateCandidate } from './venue.types';

@Injectable({ providedIn: 'root' })
export class VenueService {
  private readonly http = inject(HttpClient);
  private readonly apiBaseUrl = inject(API_CONFIG).apiBaseUrl;
  private readonly base = `${this.apiBaseUrl}/venues`;
  list(query: VenueDirectoryQuery): Observable<PaginatedVenues> { let params = new HttpParams().set('page', query.page).set('page_size', query.page_size); if (query.q) params = params.set('q', query.q); if (query.lifecycle) params = params.set('lifecycle', query.lifecycle); if (query.facility) params = params.set('facility', query.facility); return this.http.get<PaginatedVenues>(`${this.base}/`, { params }); }
  get(id: number): Observable<Venue> { return this.http.get<Venue>(`${this.base}/${id}/`); }
  duplicates(value: Partial<Venue> & { exclude_id?: number | null }): Observable<{ candidates: VenueDuplicateCandidate[] }> { return this.http.post<{ candidates: VenueDuplicateCandidate[] }>(`${this.base}/duplicates/`, value); }
  create(value: Partial<Venue>): Observable<Venue> { return this.http.post<Venue>(`${this.base}/`, value); }
  update(id: number, value: Partial<Venue>): Observable<Venue> { return this.http.patch<Venue>(`${this.base}/${id}/`, value); }
  lifecycle(id: number, action: string, reason: string): Observable<Venue> { return this.http.post<Venue>(`${this.base}/${id}/lifecycle/`, { action, reason, confirm: true }); }
  spaces(id: number): Observable<VenueSpace[]> { return this.http.get<VenueSpace[]>(`${this.base}/${id}/spaces/`); }
  createSpace(id: number, value: Partial<VenueSpace>): Observable<VenueSpace> { return this.http.post<VenueSpace>(`${this.base}/${id}/spaces/`, value); }
  updateSpace(id: number, spaceId: number, value: Partial<VenueSpace>): Observable<VenueSpace> { return this.http.patch<VenueSpace>(`${this.base}/${id}/spaces/${spaceId}/`, value); }
  spaceLifecycle(id: number, spaceId: number, action: string, reason: string): Observable<VenueSpace> { return this.http.post<VenueSpace>(`${this.base}/${id}/spaces/${spaceId}/lifecycle/`, { action, reason, confirm: true }); }
  layouts(id: number, includeRemoved = false): Observable<VenueLayoutCapacity[]> { return this.http.get<VenueLayoutCapacity[]>(`${this.base}/${id}/layouts/`, { params: includeRemoved ? { include_removed: 'true' } : {} }); }
  spaceLayouts(id: number, spaceId: number, includeRemoved = false): Observable<VenueSpaceLayoutCapacity[]> { return this.http.get<VenueSpaceLayoutCapacity[]>(`${this.base}/${id}/spaces/${spaceId}/layouts/`, { params: includeRemoved ? { include_removed: 'true' } : {} }); }
  rates(id: number): Observable<VenueHireRate[]> { return this.http.get<VenueHireRate[]>(`${this.base}/${id}/rates/`); }
  spaceRates(id: number, spaceId: number): Observable<VenueSpaceHireRate[]> { return this.http.get<VenueSpaceHireRate[]>(`${this.base}/${id}/spaces/${spaceId}/rates/`); }
  facilities(id: number, includeRemoved = false): Observable<VenueFacility[]> { return this.http.get<VenueFacility[]>(`${this.base}/${id}/facilities/`, { params: includeRemoved ? { include_removed: 'true' } : {} }); }
  spaceFacilities(id: number, spaceId: number, includeRemoved = false): Observable<VenueSpaceFacility[]> { return this.http.get<VenueSpaceFacility[]>(`${this.base}/${id}/spaces/${spaceId}/facilities/`, { params: includeRemoved ? { include_removed: 'true' } : {} }); }
  contacts(id: number): Observable<VenueContact[]> { return this.http.get<VenueContact[]>(`${this.base}/${id}/contacts/`); }
  facilityDefinitions(): Observable<FacilityDefinition[]> { return this.http.get<FacilityDefinition[]>(`${this.apiBaseUrl}/facilities/`); }
  createFacilityDefinition(value: Partial<FacilityDefinition>): Observable<FacilityDefinition> { return this.http.post<FacilityDefinition>(`${this.apiBaseUrl}/facilities/`, value); }
  updateFacilityDefinition(id: number, value: Partial<FacilityDefinition>): Observable<FacilityDefinition> { return this.http.patch<FacilityDefinition>(`${this.apiBaseUrl}/facilities/${id}/`, value); }
  saveLayout(id: number, value: { layout_code: string; capacity: number }): Observable<VenueLayoutCapacity> { return this.http.post<VenueLayoutCapacity>(`${this.base}/${id}/layouts/`, value); }
  updateLayout(id: number, layoutId: number, value: Partial<VenueLayoutCapacity>): Observable<VenueLayoutCapacity> { return this.http.patch<VenueLayoutCapacity>(`${this.base}/${id}/layouts/${layoutId}/`, value); }
  deleteLayout(id: number, layoutId: number): Observable<void> { return this.http.delete<void>(`${this.base}/${id}/layouts/${layoutId}/`); }
  saveSpaceLayout(id: number, spaceId: number, value: { layout_code: string; capacity: number }): Observable<VenueSpaceLayoutCapacity> { return this.http.post<VenueSpaceLayoutCapacity>(`${this.base}/${id}/spaces/${spaceId}/layouts/`, value); }
  updateSpaceLayout(id: number, spaceId: number, layoutId: number, value: Partial<VenueSpaceLayoutCapacity>): Observable<VenueSpaceLayoutCapacity> { return this.http.patch<VenueSpaceLayoutCapacity>(`${this.base}/${id}/spaces/${spaceId}/layouts/${layoutId}/`, value); }
  deleteSpaceLayout(id: number, spaceId: number, layoutId: number): Observable<void> { return this.http.delete<void>(`${this.base}/${id}/spaces/${spaceId}/layouts/${layoutId}/`); }
  createRate(id: number, value: Partial<VenueHireRate>): Observable<VenueHireRate> { return this.http.post<VenueHireRate>(`${this.base}/${id}/rates/`, value); }
  updateRate(id: number, rateId: number, value: Partial<VenueHireRate>): Observable<VenueHireRate> { return this.http.patch<VenueHireRate>(`${this.base}/${id}/rates/${rateId}/`, value); }
  createSpaceRate(id: number, spaceId: number, value: Partial<VenueSpaceHireRate>): Observable<VenueSpaceHireRate> { return this.http.post<VenueSpaceHireRate>(`${this.base}/${id}/spaces/${spaceId}/rates/`, value); }
  updateSpaceRate(id: number, spaceId: number, rateId: number, value: Partial<VenueSpaceHireRate>): Observable<VenueSpaceHireRate> { return this.http.patch<VenueSpaceHireRate>(`${this.base}/${id}/spaces/${spaceId}/rates/${rateId}/`, value); }
  assignFacility(id: number, facility: number, notes = '', is_active = true): Observable<VenueFacility> { return this.http.post<VenueFacility>(`${this.base}/${id}/facilities/`, { facility, notes, is_active }); }
  updateFacilityAssignment(id: number, assignmentId: number, value: Partial<VenueFacility>): Observable<VenueFacility> { return this.http.patch<VenueFacility>(`${this.base}/${id}/facilities/${assignmentId}/`, value); }
  deleteFacilityAssignment(id: number, assignmentId: number): Observable<void> { return this.http.delete<void>(`${this.base}/${id}/facilities/${assignmentId}/`); }
  assignSpaceFacility(id: number, spaceId: number, facility: number, notes = '', is_active = true): Observable<VenueSpaceFacility> { return this.http.post<VenueSpaceFacility>(`${this.base}/${id}/spaces/${spaceId}/facilities/`, { facility, notes, is_active }); }
  bulkFacilityImpact(id: number, facilityIds: readonly number[], spaceId?: number): Observable<BulkFacilityImpact> { const path = spaceId === undefined ? `${this.base}/${id}/facilities/bulk-impact/` : `${this.base}/${id}/spaces/${spaceId}/facilities/bulk-impact/`; return this.http.get<BulkFacilityImpact>(path, { params: { facility_ids: facilityIds.join(',') } }); }
  bulkAssignFacilities(id: number, facilityIds: readonly number[], options: { spaceId?: number; reactivate: boolean; reason?: string; confirm?: boolean; impact_token: string; notes_by_id?: Record<string, string> }): Observable<VenueFacility[] | VenueSpaceFacility[]> { const path = options.spaceId === undefined ? `${this.base}/${id}/facilities/bulk/` : `${this.base}/${id}/spaces/${options.spaceId}/facilities/bulk/`; return this.http.post<VenueFacility[] | VenueSpaceFacility[]>(path, { facility_ids: facilityIds, reactivate: options.reactivate, impact_token: options.impact_token, ...(options.reason ? { reason: options.reason, confirm: options.confirm === true } : {}), ...(options.notes_by_id ? { notes_by_id: options.notes_by_id } : {}) }); }
  updateSpaceFacilityAssignment(id: number, spaceId: number, assignmentId: number, value: Partial<VenueSpaceFacility>): Observable<VenueSpaceFacility> { return this.http.patch<VenueSpaceFacility>(`${this.base}/${id}/spaces/${spaceId}/facilities/${assignmentId}/`, value); }
  deleteSpaceFacilityAssignment(id: number, spaceId: number, assignmentId: number): Observable<void> { return this.http.delete<void>(`${this.base}/${id}/spaces/${spaceId}/facilities/${assignmentId}/`); }
  createContact(id: number, value: Partial<VenueContact>): Observable<VenueContact> { return this.http.post<VenueContact>(`${this.base}/${id}/contacts/`, value); }
  updateContact(id: number, contactId: number, value: Partial<VenueContact>): Observable<VenueContact> { return this.http.patch<VenueContact>(`${this.base}/${id}/contacts/${contactId}/`, value); }
  photos(id: number, status: 'active' | 'inactive' | 'all' = 'active'): Observable<VenuePhoto[]> { return this.http.get<VenuePhoto[]>(`${this.base}/${id}/photos/`, { params: { status } }); }
  uploadPhoto(id: number, value: { file: File; caption?: string; title?: string; alt_text?: string; is_cover?: boolean }): Observable<VenuePhoto> { const body = new FormData(); Object.entries(value).forEach(([key, item]) => { if (item !== undefined) body.append(key, item instanceof File ? item : String(item)); }); return this.http.post<VenuePhoto>(`${this.base}/${id}/photos/`, body); }
  updatePhoto(id: number, photoId: number, value: Partial<VenuePhoto>): Observable<VenuePhoto> { return this.http.patch<VenuePhoto>(`${this.base}/${id}/photos/${photoId}/`, value); }
  replacePhoto(id: number, photoId: number, value: { file: File; is_cover?: boolean; is_active?: boolean }): Observable<VenuePhoto> { const body = new FormData(); Object.entries(value).forEach(([key, item]) => body.append(key, item instanceof File ? item : String(item))); return this.http.patch<VenuePhoto>(`${this.base}/${id}/photos/${photoId}/`, body); }
  reorderPhotos(id: number, photo_ids: number[]): Observable<VenuePhoto[]> { return this.http.post<VenuePhoto[]>(`${this.base}/${id}/photos/reorder/`, { photo_ids }); }
  deletePhoto(id: number, photoId: number): Observable<void> { return this.http.delete<void>(`${this.base}/${id}/photos/${photoId}/`); }
  photoPreviewUrl(id: number, photoId: number): string { return `${this.base}/${id}/photos/${photoId}/preview/`; }
  photoAccessUrl(id: number, photoId: number): string { return `${this.base}/${id}/photos/${photoId}/access/`; }
  spacePhotos(id: number, spaceId: number, status: 'active' | 'inactive' | 'all' = 'active'): Observable<VenuePhoto[]> { return this.http.get<VenuePhoto[]>(`${this.base}/${id}/spaces/${spaceId}/photos/`, { params: { status } }); }
  uploadSpacePhoto(id: number, spaceId: number, value: { file: File; caption?: string; title?: string; alt_text?: string; is_cover?: boolean }): Observable<VenuePhoto> { const body = new FormData(); Object.entries(value).forEach(([key, item]) => { if (item !== undefined) body.append(key, item instanceof File ? item : String(item)); }); return this.http.post<VenuePhoto>(`${this.base}/${id}/spaces/${spaceId}/photos/`, body); }
  updateSpacePhoto(id: number, spaceId: number, photoId: number, value: Partial<VenuePhoto>): Observable<VenuePhoto> { return this.http.patch<VenuePhoto>(`${this.base}/${id}/spaces/${spaceId}/photos/${photoId}/`, value); }
  replaceSpacePhoto(id: number, spaceId: number, photoId: number, value: { file: File; is_cover?: boolean; is_active?: boolean }): Observable<VenuePhoto> { const body = new FormData(); Object.entries(value).forEach(([key, item]) => body.append(key, item instanceof File ? item : String(item))); return this.http.patch<VenuePhoto>(`${this.base}/${id}/spaces/${spaceId}/photos/${photoId}/`, body); }
  reorderSpacePhotos(id: number, spaceId: number, photo_ids: number[]): Observable<VenuePhoto[]> { return this.http.post<VenuePhoto[]>(`${this.base}/${id}/spaces/${spaceId}/photos/reorder/`, { photo_ids }); }
  deleteSpacePhoto(id: number, spaceId: number, photoId: number): Observable<void> { return this.http.delete<void>(`${this.base}/${id}/spaces/${spaceId}/photos/${photoId}/`); }
  spacePhotoPreviewUrl(id: number, spaceId: number, photoId: number): string { return `${this.base}/${id}/spaces/${spaceId}/photos/${photoId}/preview/`; }
  spacePhotoAccessUrl(id: number, spaceId: number, photoId: number): string { return `${this.base}/${id}/spaces/${spaceId}/photos/${photoId}/access/`; }
  activity(id: number): Observable<VenueActivity[]> { return this.http.get<VenueActivity[]>(`${this.base}/${id}/activity/`); }
  associations(id: number): Observable<VenueAssociation> { return this.http.get<VenueAssociation>(`${this.base}/${id}/associations/`); }
  dependencies(id: number): Observable<VenueDependencies> { return this.http.get<VenueDependencies>(`${this.base}/${id}/dependencies/`); }
  spaceActivity(id: number, spaceId: number): Observable<VenueActivity[]> { return this.http.get<VenueActivity[]>(`${this.base}/${id}/spaces/${spaceId}/activity/`); }
  spaceDependencies(id: number, spaceId: number): Observable<VenueDependencies> { return this.http.get<VenueDependencies>(`${this.base}/${id}/spaces/${spaceId}/dependencies/`); }
}
