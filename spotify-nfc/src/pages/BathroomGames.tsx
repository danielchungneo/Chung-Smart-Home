import { Navigate, useParams } from 'react-router-dom'
import { useEffect } from 'react'
import {
  captureBathroomTokenFromLocation,
  getStoredBathroomToken,
} from '../bathroomArtApi'

/** Legacy route — games now live on the hub toggle. */
export function BathroomGames() {
  const { token: pathToken } = useParams()

  useEffect(() => {
    captureBathroomTokenFromLocation(pathToken) || getStoredBathroomToken()
  }, [pathToken])

  return <Navigate to="/bathroom-art?tab=games" replace />
}
