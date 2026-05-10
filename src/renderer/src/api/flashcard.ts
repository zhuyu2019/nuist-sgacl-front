import request from '@/utils/http'

export function fetchDeckList(params: { page?: number; size?: number }) {
  return request.get<Api.Flashcard.DeckListResponse>({
    url: '/api/flashcard/deck/list',
    params
  })
}

export function fetchCreateDeck(params: Api.Flashcard.DeckCreate) {
  return request.post<Api.Flashcard.DeckItem>({
    url: '/api/flashcard/deck',
    params
  })
}

export function fetchUpdateDeck(id: string, params: Api.Flashcard.DeckUpdate) {
  return request.put({
    url: `/api/flashcard/deck/${id}`,
    params
  })
}

export function fetchDeleteDeck(id: string) {
  return request.del({
    url: `/api/flashcard/deck/${id}`
  })
}

export function fetchCardList(deckId: string, params: { page?: number; size?: number }) {
  return request.get<Api.Flashcard.CardListResponse>({
    url: '/api/flashcard/card/list',
    params: { ...params, deck_id: deckId }
  })
}

export function fetchCreateCard(params: Api.Flashcard.CardCreate) {
  return request.post<Api.Flashcard.CardItem>({
    url: '/api/flashcard/card',
    params
  })
}

export function fetchUpdateCard(id: string, params: Api.Flashcard.CardUpdate) {
  return request.put({
    url: `/api/flashcard/card/${id}`,
    params
  })
}

export function fetchDeleteCard(id: string) {
  return request.del({
    url: `/api/flashcard/card/${id}`
  })
}

export function fetchDueCards(deckId: string, limit = 20) {
  return request.get<Api.Flashcard.CardItem[]>({
    url: '/api/flashcard/review/due',
    params: { deck_id: deckId, limit }
  })
}

export function fetchSubmitReview(cardId: string, quality: number) {
  return request.post<Api.Flashcard.CardItem>({
    url: `/api/flashcard/review/${cardId}`,
    params: { quality }
  })
}

export function fetchDeckStats(deckId: string) {
  return request.get<Api.Flashcard.DeckStats>({
    url: `/api/flashcard/stats/${deckId}`
  })
}

export function fetchAllDeckStats() {
  return request.get<Api.Flashcard.DeckStats[]>({
    url: '/api/flashcard/stats'
  })
}

export function fetchResetReview(params: { cardId?: string; deckId?: string }) {
  return request.get<{ count: number; message: string }>({
    url: '/api/flashcard/review/reset',
    params
  })
}

export function fetchReviewBatch(deckId: string, size = 10) {
  return request.get<Api.Flashcard.CardItem[]>({
    url: '/api/flashcard/review/batch',
    params: { deck_id: deckId, size }
  })
}

export function fetchFullReview(deckId: string) {
  return request.get<Api.Flashcard.CardItem[]>({
    url: '/api/flashcard/review/full',
    params: { deck_id: deckId }
  })
}

export function fetchFavoriteCards(deckId: string) {
  return request.get<Api.Flashcard.CardItem[]>({
    url: '/api/flashcard/review/favorites',
    params: { deck_id: deckId }
  })
}

export function fetchToggleFavorite(cardId: string) {
  return request.post<{ isFavorite: number }>({
    url: `/api/flashcard/card/${cardId}/favorite`
  })
}

export function fetchSearchFlashcards(keyword: string) {
  return request.get<Api.Flashcard.CardItem[]>({
    url: '/api/flashcard/search',
    params: { keyword }
  })
}
