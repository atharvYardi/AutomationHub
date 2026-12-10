import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { DirectoryGroup, ManagerInfo } from './auth.models';

const GRAPH = 'https://graph.microsoft.com/v1.0';
const MAX_GROUP_PAGES = 5;

export interface GraphUser {
  id: string;
  displayName: string | null;
  mail: string | null;
  userPrincipalName: string | null;
  department: string | null;
  jobTitle: string | null;
  userType: string | null;
}

interface GraphPage<T> {
  value: T[];
  '@odata.nextLink'?: string;
}

/**
 * Thin Microsoft Graph client. It is stateless: callers pass the access token, which keeps this service free of
 * a dependency on AuthService. Methods throw HttpErrorResponse on failure (404 = "not set" for manager / photo).
 */
@Injectable({ providedIn: 'root' })
export class GraphService {
  private readonly http = inject(HttpClient);

  private headers(token: string): HttpHeaders {
    return new HttpHeaders({ Authorization: `Bearer ${token}` });
  }

  getMe(token: string): Promise<GraphUser> {
    const select = 'id,displayName,mail,userPrincipalName,department,jobTitle,userType';
    return firstValueFrom(this.http.get<GraphUser>(`${GRAPH}/me?$select=${select}`, { headers: this.headers(token) }));
  }

  getManager(token: string): Promise<ManagerInfo> {
    return firstValueFrom(
      this.http.get<{ displayName: string | null; mail: string | null; jobTitle: string | null }>(
        `${GRAPH}/me/manager?$select=displayName,mail,jobTitle`,
        { headers: this.headers(token) },
      ),
    ).then((m) => ({ displayName: m.displayName ?? '', email: m.mail, jobTitle: m.jobTitle }));
  }

  /** Returns the photo as a data: URL so it needs no object-URL lifetime management. */
  async getPhoto(token: string): Promise<string> {
    const blob = await firstValueFrom(
      this.http.get(`${GRAPH}/me/photo/$value`, { headers: this.headers(token), responseType: 'blob' }),
    );
    return new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
  }

  /** Security groups the user belongs to (including nested). Needs the GroupMember.Read.All delegated permission. */
  async getGroups(token: string): Promise<DirectoryGroup[]> {
    const groups: DirectoryGroup[] = [];
    let url: string | undefined = `${GRAPH}/me/transitiveMemberOf/microsoft.graph.group?$select=id,displayName&$top=999`;

    for (let page = 0; url && page < MAX_GROUP_PAGES; page++) {
      const response: GraphPage<{ id: string; displayName: string | null }> = await firstValueFrom(
        this.http.get<GraphPage<{ id: string; displayName: string | null }>>(url, { headers: this.headers(token) }),
      );
      groups.push(...response.value.map((g) => ({ id: g.id, name: g.displayName })));
      url = response['@odata.nextLink'];
    }
    return groups;
  }
}
