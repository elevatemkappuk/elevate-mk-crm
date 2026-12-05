import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';

import { API_CONFIG } from '../http/api-config';
import { CatalogueActivity, CatalogueImpact, CatalogueMutationMeta, FacilityCategory, FacilityDefinition, LayoutType } from './catalogue.types';

@Injectable({ providedIn: 'root' })
export class CatalogueService {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(API_CONFIG).apiBaseUrl}/catalogue`;

  categories(filters: { q?: string; active?: string } = {}): Observable<FacilityCategory[]> { return this.http.get<FacilityCategory[]>(`${this.base}/categories/`, { params: this.params(filters) }); }
  category(id: string): Observable<FacilityCategory> { return this.http.get<FacilityCategory>(`${this.base}/categories/${encodeURIComponent(id)}/`); }
  createCategory(payload: Pick<FacilityCategory, 'name' | 'description'>): Observable<FacilityCategory> { return this.http.post<FacilityCategory>(`${this.base}/categories/`, payload); }
  updateCategory(id: string, payload: Partial<Pick<FacilityCategory, 'name' | 'description'>>, meta: CatalogueMutationMeta = {}): Observable<FacilityCategory> { return this.http.patch<FacilityCategory>(`${this.base}/categories/${encodeURIComponent(id)}/`, { ...payload, ...meta }); }

  facilities(filters: { q?: string; active?: string; category?: string } = {}): Observable<FacilityDefinition[]> { return this.http.get<FacilityDefinition[]>(`${this.base}/facilities/`, { params: this.params(filters) }); }
  facility(id: number): Observable<FacilityDefinition> { return this.http.get<FacilityDefinition>(`${this.base}/facilities/${id}/`); }
  createFacility(payload: { name: string; category: string | null; description: string }): Observable<FacilityDefinition> { return this.http.post<FacilityDefinition>(`${this.base}/facilities/`, payload); }
  updateFacility(id: number, payload: Partial<{ name: string; category: string | null; description: string }>, meta: CatalogueMutationMeta = {}): Observable<FacilityDefinition> { return this.http.patch<FacilityDefinition>(`${this.base}/facilities/${id}/`, { ...payload, ...meta }); }

  layouts(filters: { q?: string; active?: string } = {}): Observable<LayoutType[]> { return this.http.get<LayoutType[]>(`${this.base}/layout-types/`, { params: this.params(filters) }); }
  layout(id: string): Observable<LayoutType> { return this.http.get<LayoutType>(`${this.base}/layout-types/${encodeURIComponent(id)}/`); }
  createLayout(payload: { name: string; description: string; icon_identifier: string | null }): Observable<LayoutType> { return this.http.post<LayoutType>(`${this.base}/layout-types/`, payload); }
  updateLayout(id: string, payload: Partial<{ name: string; description: string; icon_identifier: string | null }>, meta: CatalogueMutationMeta = {}): Observable<LayoutType> { return this.http.patch<LayoutType>(`${this.base}/layout-types/${encodeURIComponent(id)}/`, { ...payload, ...meta }); }

  lifecycle(kind: 'category' | 'facility' | 'layout', id: string | number, action: 'deactivate' | 'reactivate', meta: CatalogueMutationMeta): Observable<FacilityCategory | FacilityDefinition | LayoutType> { return this.http.post<FacilityCategory | FacilityDefinition | LayoutType>(`${this.base}/lifecycle/${kind}/${encodeURIComponent(String(id))}/`, { action, ...meta }); }
  impact(kind: 'category' | 'facility' | 'layout', id: string | number): Observable<CatalogueImpact> { return this.http.get<CatalogueImpact>(`${this.base}/impact/${kind}/${encodeURIComponent(String(id))}/`); }
  reorder(kind: 'categories' | 'layout-types', identifiers: readonly string[]): Observable<{ updated: number }> { return this.http.post<{ updated: number }>(`${this.base}/${kind}/reorder/`, { identifiers }); }
  activity(entityType: 'FacilityCategory' | 'FacilityDefinition' | 'LayoutType' | 'EventsCatalogue', id: string): Observable<CatalogueActivity[]> { return this.http.get<CatalogueActivity[]>(`${this.base}/activity/${entityType}/${encodeURIComponent(id)}/`); }

  private params(filters: Record<string, string | undefined>): HttpParams { let params = new HttpParams(); for (const [key, value] of Object.entries(filters)) if (value) params = params.set(key, value); return params; }
}
