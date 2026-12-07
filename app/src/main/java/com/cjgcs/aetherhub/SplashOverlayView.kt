package com.cjgcs.aetherhub

import android.animation.Animator
import android.animation.AnimatorListenerAdapter
import android.animation.AnimatorSet
import android.animation.ObjectAnimator
import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RadialGradient
import android.graphics.Shader
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.SystemClock
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.animation.AccelerateInterpolator
import android.view.animation.DecelerateInterpolator
import android.view.animation.PathInterpolator
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView

/**
 * Edge-to-edge native launch screen built directly on the Cyber Aurora Star-Core icon.
 *
 * Handoff choreography:
 * 1. Matches Android 12+ system splash screen (#02050A background + 160dp centered icon)
 *    with zero jump or color flash.
 * 2. Awakening phase: Google 4-color ambient aura blooms behind the vortex while the icon
 *    gently rotates (+16deg) and the wide-tracked "CJA / AETHER HUB" brand glides in.
 * 3. Portal Warp reveal: once WebView finishes loading (min 700ms, max 2200ms failsafe),
 *    the icon accelerates into a smooth zoom-through spin as the obsidian curtain dissolves
 *    directly into the live workspace.
 */
class SplashOverlayView(
    context: Context,
    private val onExitStart: () -> Unit,
    private val onExitComplete: () -> Unit
) : FrameLayout(context) {

    private val haloView: AuroraHaloView
    private val iconView: ImageView
    private val brandContainer: LinearLayout

    private val createdAtMs = SystemClock.elapsedRealtime()
    private var contentReady = false
    private var exitStarted = false
    private var entranceAnimator: AnimatorSet? = null

    private val failsafeRunnable = Runnable {
        contentReady = true
        maybeStartExit()
    }

    init {
        setBackgroundColor(COLOR_OBSIDIAN)
        isClickable = true
        isFocusable = true

        // 1. Google 4-color ambient aurora halo centered behind the icon
        haloView = AuroraHaloView(context).apply {
            val sizePx = dp(320)
            layoutParams = LayoutParams(sizePx, sizePx, Gravity.CENTER)
            alpha = 0f
            scaleX = 0.72f
            scaleY = 0.72f
        }
        addView(haloView)

        // 2. Centered Cyber Aurora Star-Core emblem (matches OS splash 160dp center)
        iconView = ImageView(context).apply {
            val sizePx = dp(160)
            layoutParams = LayoutParams(sizePx, sizePx, Gravity.CENTER)
            setImageResource(R.drawable.splash_icon_emblem)
            scaleType = ImageView.ScaleType.FIT_CENTER
            contentDescription = "CJA"
        }
        addView(iconView)

        // 3. Futuristic brand wordmark + Google 4-color accent dots positioned cleanly below icon
        brandContainer = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_HORIZONTAL
            layoutParams = LayoutParams(
                LayoutParams.WRAP_CONTENT,
                LayoutParams.WRAP_CONTENT,
                Gravity.CENTER
            ).apply {
                topMargin = dp(138)
            }
            alpha = 0f
            translationY = dp(14).toFloat()
        }

        val titleView = TextView(context).apply {
            text = "C J A"
            setTextColor(Color.parseColor("#F1F5FF"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 22f)
            typeface = Typeface.create("sans-serif-medium", Typeface.BOLD)
            letterSpacing = 0.32f
            gravity = Gravity.CENTER
        }
        brandContainer.addView(titleView)

        val subtitleRow = LinearLayout(context).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply {
                topMargin = dp(10)
            }
        }

        val googleColors = intArrayOf(
            Color.parseColor("#4285F4"),
            Color.parseColor("#EA4335"),
            Color.parseColor("#FBBC05"),
            Color.parseColor("#34A853")
        )
        googleColors.forEachIndexed { idx, color ->
            val dot = View(context).apply {
                val dotSize = dp(5)
                layoutParams = LinearLayout.LayoutParams(dotSize, dotSize).apply {
                    marginEnd = if (idx == googleColors.lastIndex) dp(8) else dp(5)
                }
                background = GradientDrawable().apply {
                    shape = GradientDrawable.OVAL
                    setColor(color)
                }
            }
            subtitleRow.addView(dot)
        }

        val subText = TextView(context).apply {
            text = "AETHER HUB"
            setTextColor(Color.parseColor("#8CA6CC"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
            typeface = Typeface.create("sans-serif", Typeface.NORMAL)
            letterSpacing = 0.24f
        }
        subtitleRow.addView(subText)

        brandContainer.addView(subtitleRow)
        addView(brandContainer)

        post { startEntrance() }
        postDelayed(failsafeRunnable, MAX_WAIT_MS)
    }

    private fun startEntrance() {
        val smoothOut = PathInterpolator(0.22f, 1f, 0.36f, 1f)

        val iconSpin = ObjectAnimator.ofFloat(iconView, View.ROTATION, 0f, 16f).apply {
            duration = 680L
            interpolator = smoothOut
        }
        val iconScaleX = ObjectAnimator.ofFloat(iconView, View.SCALE_X, 0.96f, 1.04f).apply {
            duration = 680L
            interpolator = smoothOut
        }
        val iconScaleY = ObjectAnimator.ofFloat(iconView, View.SCALE_Y, 0.96f, 1.04f).apply {
            duration = 680L
            interpolator = smoothOut
        }

        val haloAlpha = ObjectAnimator.ofFloat(haloView, View.ALPHA, 0f, 0.95f).apply {
            duration = 560L
            interpolator = DecelerateInterpolator()
        }
        val haloScaleX = ObjectAnimator.ofFloat(haloView, View.SCALE_X, 0.72f, 1.12f).apply {
            duration = 680L
            interpolator = smoothOut
        }
        val haloScaleY = ObjectAnimator.ofFloat(haloView, View.SCALE_Y, 0.72f, 1.12f).apply {
            duration = 680L
            interpolator = smoothOut
        }
        val haloSpin = ObjectAnimator.ofFloat(haloView, View.ROTATION, 0f, 24f).apply {
            duration = 820L
            interpolator = DecelerateInterpolator()
        }

        val brandAlpha = ObjectAnimator.ofFloat(brandContainer, View.ALPHA, 0f, 1f).apply {
            startDelay = 120L
            duration = 420L
            interpolator = DecelerateInterpolator()
        }
        val brandSlide = ObjectAnimator.ofFloat(brandContainer, View.TRANSLATION_Y, dp(14).toFloat(), 0f).apply {
            startDelay = 120L
            duration = 460L
            interpolator = smoothOut
        }

        entranceAnimator = AnimatorSet().apply {
            playTogether(
                iconSpin, iconScaleX, iconScaleY,
                haloAlpha, haloScaleX, haloScaleY, haloSpin,
                brandAlpha, brandSlide
            )
            start()
        }
    }

    fun markContentReady() {
        if (contentReady) return
        contentReady = true
        maybeStartExit()
    }

    private fun maybeStartExit() {
        if (!contentReady || exitStarted) return
        val elapsed = SystemClock.elapsedRealtime() - createdAtMs
        val remaining = MIN_DISPLAY_MS - elapsed
        if (remaining > 0L) {
            postDelayed({ runPortalExit() }, remaining)
        } else {
            runPortalExit()
        }
    }

    private fun runPortalExit() {
        if (exitStarted) return
        exitStarted = true
        removeCallbacks(failsafeRunnable)
        entranceAnimator?.cancel()

        onExitStart()

        val warpCurve = PathInterpolator(0.4f, 0f, 0.2f, 1f)

        val iconZoomX = ObjectAnimator.ofFloat(iconView, View.SCALE_X, iconView.scaleX, 2.55f).apply {
            duration = 440L
            interpolator = warpCurve
        }
        val iconZoomY = ObjectAnimator.ofFloat(iconView, View.SCALE_Y, iconView.scaleY, 2.55f).apply {
            duration = 440L
            interpolator = warpCurve
        }
        val iconSpin = ObjectAnimator.ofFloat(iconView, View.ROTATION, iconView.rotation, iconView.rotation + 32f).apply {
            duration = 440L
            interpolator = warpCurve
        }
        val iconFade = ObjectAnimator.ofFloat(iconView, View.ALPHA, iconView.alpha, 0f).apply {
            startDelay = 90L
            duration = 320L
            interpolator = AccelerateInterpolator()
        }

        val haloZoomX = ObjectAnimator.ofFloat(haloView, View.SCALE_X, haloView.scaleX, 1.85f).apply {
            duration = 420L
            interpolator = warpCurve
        }
        val haloZoomY = ObjectAnimator.ofFloat(haloView, View.SCALE_Y, haloView.scaleY, 1.85f).apply {
            duration = 420L
            interpolator = warpCurve
        }
        val haloFade = ObjectAnimator.ofFloat(haloView, View.ALPHA, haloView.alpha, 0f).apply {
            duration = 320L
        }

        val brandFade = ObjectAnimator.ofFloat(brandContainer, View.ALPHA, brandContainer.alpha, 0f).apply {
            duration = 240L
        }
        val brandDrop = ObjectAnimator.ofFloat(brandContainer, View.TRANSLATION_Y, brandContainer.translationY, dp(10).toFloat()).apply {
            duration = 240L
        }

        val curtainFade = ObjectAnimator.ofFloat(this, View.ALPHA, 1f, 0f).apply {
            startDelay = 120L
            duration = 340L
            interpolator = DecelerateInterpolator()
        }

        AnimatorSet().apply {
            playTogether(
                iconZoomX, iconZoomY, iconSpin, iconFade,
                haloZoomX, haloZoomY, haloFade,
                brandFade, brandDrop,
                curtainFade
            )
            addListener(object : AnimatorListenerAdapter() {
                override fun onAnimationEnd(animation: Animator) {
                    onExitComplete()
                }
            })
            start()
        }
    }

    override fun onDetachedFromWindow() {
        removeCallbacks(failsafeRunnable)
        entranceAnimator?.cancel()
        super.onDetachedFromWindow()
    }

    private fun dp(value: Int): Int =
        TypedValue.applyDimension(
            TypedValue.COMPLEX_UNIT_DIP,
            value.toFloat(),
            resources.displayMetrics
        ).toInt()

    /**
     * Soft multi-point radial glow painted in the 4 Google brand colors behind the star-core emblem.
     */
    private class AuroraHaloView(context: Context) : View(context) {
        private data class GlowBlob(val dx: Float, val dy: Float, val color: Int)

        private val paint = Paint(Paint.ANTI_ALIAS_FLAG)
        private val shaders = arrayOfNulls<RadialGradient>(4)
        private val blobs = arrayOf(
            GlowBlob(-0.18f, -0.14f, 0x554285F4), // Google Blue (top-left)
            GlowBlob(0.18f, -0.14f, 0x4DEA4335),  // Google Red (top-right)
            GlowBlob(-0.14f, 0.18f, 0x45FBBC05),  // Google Yellow (bottom-left)
            GlowBlob(0.18f, 0.16f, 0x4D34A853)    // Google Green (bottom-right)
        )

        override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
            super.onSizeChanged(w, h, oldw, oldh)
            val radius = (minOf(w, h) * 0.36f).coerceAtLeast(1f)
            val cx = w / 2f
            val cy = h / 2f
            for (i in blobs.indices) {
                val b = blobs[i]
                val ox = cx + w * b.dx
                val oy = cy + h * b.dy
                shaders[i] = RadialGradient(
                    ox, oy, radius,
                    intArrayOf(b.color, b.color and 0x00FFFFFF),
                    floatArrayOf(0f, 1f),
                    Shader.TileMode.CLAMP
                )
            }
        }

        override fun onDraw(canvas: Canvas) {
            super.onDraw(canvas)
            val cx = width / 2f
            val cy = height / 2f
            val radius = minOf(width, height) * 0.36f
            for (i in blobs.indices) {
                val shader = shaders[i] ?: continue
                val b = blobs[i]
                paint.shader = shader
                canvas.drawCircle(
                    cx + width * b.dx,
                    cy + height * b.dy,
                    radius,
                    paint
                )
            }
        }
    }

    companion object {
        private const val COLOR_OBSIDIAN = 0xFF02050A.toInt()
        private const val MIN_DISPLAY_MS = 700L
        private const val MAX_WAIT_MS = 2200L
    }
}
