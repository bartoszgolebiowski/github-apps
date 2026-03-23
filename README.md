# GitHub Apps Org Provisioner (M2M)

Express backend, który działa w modelu GitHub App M2M i realizuje trzy operacje:

- przypisanie wielu użytkowników do organizacji przez invitation flow,
- utworzenie repozytorium w organizacji,
- przypisanie użytkowników do repozytorium jako collaborators.

## Założenia MVP

- Tryb M2M (bez OAuth2 użytkownika)
- Jedno `GITHUB_INSTALLATION_ID` z env
- Token instalacji cache'owany in-memory
- Rotacja tokena co `TOKEN_REFRESH_INTERVAL_MINUTES` (domyślnie 5 min)
- Retry 1x po `401` z wymuszoną rotacją tokena
- CORS wyłączony (dev-only)

## Wymagane zmienne środowiskowe

Skopiuj `.env.example` do `.env` i uzupełnij:

- `GITHUB_APP_ID`
- `GITHUB_INSTALLATION_ID`
- `GITHUB_PRIVATE_KEY_PATH`
- `GITHUB_API_URL` (opcjonalnie, domyślnie `https://api.github.com`)
- `GITHUB_REQUEST_TIMEOUT_MS`
- `TOKEN_REFRESH_INTERVAL_MINUTES` (5 lub 10)

## Uruchomienie lokalne

1. Zainstaluj Node.js 18+ i npm.
2. Zainstaluj zależności:

```bash
npm install
```

3. Start dev:

```bash
npm run dev
```

### Endpointy

- `GET /health`
- `POST /api/organizations/:org/invitations/bulk`
- `POST /api/organizations/:org/repos`
- `POST /api/organizations/:org/repos/:repo/collaborators/bulk`
- `POST /api/provisioning/repository`

### Przykład: cały flow

```json
{
	"org": "twoja-organizacja",
	"repo": {
		"name": "demo-repo",
		"description": "Provisioned by GitHub App",
		"private": true,
		"autoInit": true
	},
	"orgMembers": [
		{
			"username": "user-one",
			"role": "direct_member"
		},
		{
			"username": "user-two",
			"role": "direct_member"
		}
	],
	"repoCollaborators": [
		{
			"username": "user-one",
			"permission": "admin"
		},
		{
			"username": "user-two",
			"permission": "push"
		}
	]
}
```

## Uruchomienie przez Docker Compose

```bash
docker compose up --build
```

## Provisioning z YAML

Skrypt `scripts/provision-from-yaml.js` automatyzuje tworzenie repozytoriów, zespołów i dodawanie członków:

```bash
node scripts/provision-from-yaml.js provisioning-config.yaml
```

Struktura YAML:
```yaml
organization: nazw-org

repositories:
  - name: api-service
    description: Backend API
    private: true
    autoInit: true
    members:
      - username: user1
      - username: user2
      - email: user@example.com
```

Script będzie:
1. Tworzyć repozytorium
2. Tworzyć team o nazwie `{repo-name}-team`
3. Dodawać członków do teamu
4. Przypisywać team do repozytorium (z uprawnieniami push)

## Wymagane uprawnienia GitHub App

- Organization members: write
- Administration: write
- Metadata: read

## Bezpieczeństwo

- Tokeny nie są logowane (redaction loggera)
- Sekrety tylko przez env
- Nie commituj `.env` ani klucza prywatnego
