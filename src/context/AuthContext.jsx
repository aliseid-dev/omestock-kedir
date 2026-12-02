import React, { createContext, useContext } from 'react'
import { useUser, useClerk } from '@clerk/clerk-react'
import { useQuery, useMutation } from 'convex/react'
import { api } from '../../convex/_generated/api'

export const AuthContext = createContext(null)

export const getAvatar = (name = '', email = '') => {
  if (name && name.trim()) {
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)
  }
  if (email && email.trim()) {
    return email.slice(0, 2).toUpperCase()
  }
  return 'OM'
}

export function AuthProvider({ children }) {
  const { isLoaded: clerkLoaded, isSignedIn, user: clerkUser } = useUser()
  const { signOut, openUserProfile } = useClerk()
  const updateMyProfileMutation = useMutation(api.users.updateMyProfile)
  const updateStaffMemberMutation = useMutation(api.users.updateStaffMember)

  // Query linked Convex user profile by Clerk user ID
  const convexUser = useQuery(
    api.users.getUser,
    clerkUser?.id ? { userId: clerkUser.id } : 'skip'
  )

  // Loading indicator: waiting for Clerk or Convex query to resolve
  const authLoading = !clerkLoaded || (isSignedIn && convexUser === undefined)

  const isOwner = convexUser?.role === 'owner' || convexUser?.role === 'admin'
  const isSalesperson = convexUser?.role === 'salesperson'
  const isPending = isSalesperson && convexUser?.status === 'pending'
  const isApproved = convexUser?.status === 'approved' || isOwner

  const currentUser = convexUser
    ? {
        ...convexUser,
        id: convexUser._id,
        name: convexUser.name,
        role: convexUser.role,
        isOwner,
        email: convexUser.email,
        storeId: convexUser.storeId,
        storeName: convexUser.storeName,
        allowCreditSales: convexUser.allowCreditSales,
        canManageStock: isOwner || Boolean(convexUser.canManageStock),
        canManageStaff: isOwner || Boolean(convexUser.canManageStaff),
        passcode: '1234', // default POS passcode for fast testing
      }
    : clerkUser
    ? {
        id: clerkUser.id,
        name: clerkUser.fullName || clerkUser.firstName || 'User',
        email: clerkUser.primaryEmailAddress?.emailAddress || '',
        role: 'salesperson',
        isOwner: false,
      }
    : null

  // Backwards compatibility for any legacy references to firebaseUser
  const firebaseUser = clerkUser
    ? {
        uid: clerkUser.id,
        id: clerkUser.id,
        displayName: clerkUser.fullName || clerkUser.firstName || 'User',
        email: clerkUser.primaryEmailAddress?.emailAddress || '',
      }
    : null

  const permissions = {
    isOwner,
    isAdmin: convexUser?.role === 'admin',
    canManageStock: isOwner || Boolean(convexUser?.canManageStock),
    canManageStaff: isOwner || Boolean(convexUser?.canManageStaff),
    canProcessSale: true,
  }

  const signOutUser = async () => {
    try {
      await signOut()
    } catch (e) {
      console.warn('Sign out error:', e)
    }
  }

  const updateUserProfile = async (newName) => {
    const trimmed = (newName || '').trim()
    if (!trimmed) throw new Error('Display name cannot be blank.')
    if (!clerkUser?.id) throw new Error('No active user session.')

    // 1. Update Clerk profile name if supported
    try {
      const parts = trimmed.split(/\s+/)
      const firstName = parts[0] || trimmed
      const lastName = parts.slice(1).join(' ')
      await clerkUser.update({ firstName, lastName })
    } catch (e) {
      console.warn('Clerk profile update skipped/failed:', e)
    }

    // 2. Update Convex user record (with fallback to updateStaffMember if updateMyProfile isn't deployed yet)
    try {
      await updateMyProfileMutation({
        userId: clerkUser.id,
        name: trimmed,
      })
    } catch (err) {
      if (convexUser?._id) {
        await updateStaffMemberMutation({
          staffId: convexUser._id,
          name: trimmed,
          role: convexUser.role || 'salesperson',
          status: convexUser.status || 'approved',
        })
      } else {
        throw err
      }
    }
  }

  return (
    <AuthContext.Provider
      value={{
        clerkUser,
        convexUser,
        firebaseUser, // compatibility alias
        currentUser,
        authLoading,
        isSignedIn,
        isOwner,
        isSalesperson,
        isPending,
        isApproved,
        permissions,
        signOutUser,
        updateUserProfile,
        openUserProfile,
        getAvatar,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const authCtx = useContext(AuthContext)
  if (!authCtx) throw new Error('useAuth must be used within an AuthProvider')
  return authCtx
}
