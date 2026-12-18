package com.mednexus.tenant;

/** Holds the institution id of the current request (set by JwtAuthFilter, cleared after the request). */
public final class TenantContext {

    private static final ThreadLocal<Long> CURRENT = new ThreadLocal<>();

    private TenantContext() {}

    public static void set(Long institutionId) { CURRENT.set(institutionId); }

    public static Long get() { return CURRENT.get(); }

    public static void clear() { CURRENT.remove(); }
}