# PySide6 desktop apps

The user's own apps are single-file PySide6 `.pyw` programs with Pillow. Everything in this skill
applies; this file translates it. Reference code: the glass widget at
`C:\Users\danyn\Downloads\spotify_glass_widget.pyw`, and Prism in `spotify-glass-library\` in their
Claude Code folder, both on their Windows PC. When they are reachable, read the real code first and
borrow its values; otherwise use `glass.md`. Check memory for known crashes and quirks before threading.

## Glass in Qt

Qt has no backdrop filter. The widget's technique:

1. Get the wallpaper for the monitor, crop the region behind the card with padding of twice the blur.
2. Downscale by 4, Gaussian blur at `blur/4`, upscale. Far faster and smoother than blurring full size.
3. Enhance saturation, then alpha-composite the tint from `glass.md`.
4. Measure mean luminance; above 0.66 use dark text.
5. Paint in one `paintEvent`: shadow, clipped rounded glass, sheen gradient, 1px edge, then content.
6. Recompute on a debounced timer after move (12ms single shot) and slowly in the background.

```python
def paintEvent(self, _):
    p = QPainter(self)
    p.setRenderHints(QPainter.Antialiasing | QPainter.SmoothPixmapTransform | QPainter.TextAntialiasing)
    p.drawImage(0, 0, self.shadow)
    path = QPainterPath(); path.addRoundedRect(card, RADIUS, RADIUS)
    p.save(); p.setClipPath(path)
    p.drawImage(card.topLeft(), self.glass_img)
    sheen = QLinearGradient(card.topLeft(), card.bottomLeft())
    sheen.setColorAt(0, QColor(255, 255, 255, 40))
    sheen.setColorAt(.45, QColor(255, 255, 255, 6))
    sheen.setColorAt(1, QColor(255, 255, 255, 0))
    p.fillRect(card, sheen); p.restore()
    p.setPen(QPen(QColor(255, 255, 255, 85), 1))
    p.drawRoundedRect(card.adjusted(.5, .5, -.5, -.5), RADIUS - .5, RADIUS - .5)
```

Painting one custom widget beats a tree of styled `QWidget`s: nothing fights the look, and animation is
just changing a number and calling `update()`.

Windows 11 also offers native materials through `DwmSetWindowAttribute`
(`DWMWA_SYSTEMBACKDROP_TYPE` 38 for Mica or Acrylic, `DWMWA_WINDOW_CORNER_PREFERENCE` 33 for rounded
corners). Not tested here, and it gives less control than the painted glass the user likes.

## Type

`Segoe UI Variable Display` for titles, `Segoe UI Variable Text` for small text, with the fallback chain
in the widget. Title 15px DemiBold, secondary 13px, `setPixelSize` not point size so it stays exact.
`QFontMetricsF.elidedText` for anything a user supplies. Tabular figures for times:
`font.setFeature(QFont.Tag("tnum"), 1)`, checked on PySide6 6.12.

Filled glyph icons drawn with `QPainterPath` stay crisp at every scale and take the adaptive text
colour directly, so no asset files are needed.

## Motion

```python
anim = QVariantAnimation(self, startValue=0.0, endValue=1.0, duration=240)
curve = QEasingCurve(QEasingCurve.BezierSpline)
curve.addCubicBezierSegment(QPointF(.22, 1), QPointF(.36, 1), QPointF(1, 1))   # --ease-out
anim.setEasingCurve(curve)
anim.valueChanged.connect(self._set_progress)   # store it, call update()
anim.start()
```

Built-ins that match the tokens: `OutQuint` for `--ease-out`, `OutExpo` for `--ease-expo`,
`InOutQuart` for `--ease-in-out`, `OutCubic` for `--ease-soft`, `InCubic` for `--ease-exit`.

The durations in `motion.md` apply unchanged: press 100 to 160ms, menus 240ms, panels 300ms.

Keep one animation object per property and re-target it from its current value, so a second click
continues rather than jumps. To interrupt: read `anim.currentValue()`, `setStartValue` to it, set the
new end, `start()`. Press feedback scales around the centre through `p.translate` and `p.scale`.

Springs: a `QTimer` at 16ms stepping the same integrator as `createSpring` in `assets/motion.js`,
using real elapsed time from `QElapsedTimer`, stopping once settled so an idle app costs nothing.

Window fade: `QPropertyAnimation(self, b"windowOpacity")`. Avoid `QGraphicsOpacityEffect` on large
trees, which is slow. Avoid animating `geometry` through layouts, which reflows everything; paint the
motion instead and change the real geometry once at the end.

Respect the system setting: on Windows read `SPI_GETCLIENTAREAANIMATION` (0x1042) through
`ctypes.windll.user32.SystemParametersInfoW` and shorten motion when it is off.

## Layout and behaviour

- One job per window. The user wants simple apps.
- No `QMessageBox`, toasts or pop-ups unless asked. Errors appear inline where the action happened.
- Frameless windows need drag, resize and a way to close that feels native.
- Scale with `devicePixelRatio`; set `HighDpiScaleFactorRoundingPolicy.PassThrough` before the app is
  created. Paint at physical pixels so hairlines stay 1px.
- Menus: style with QSS from `glass.md`, then remove the system drop shadow with
  `Qt.NoDropShadowWindowHint`.
- Long work off the UI thread, results back through signals. Do not let Qt or Pillow objects be
  collected on a worker thread; that has crashed these apps before.

## When Qt is not enough

`QWebEngineView` gives the full web stack inside the app, which is how Prism's year-in-review runs a
WebGL shader and GSAP. Installed on the user's PC. Use it for rich one-off scenes, not everyday UI.

- Vendor scripts and fonts locally. No CDN in an app.
- Transparent page: `view.page().setBackgroundColor(Qt.transparent)` and a translucent window.
- Bridge values with `QWebChannel`, or `page().runJavaScript` for one-way updates.
- Everything in `motion.md`, `scroll-gsap.md` and `threed.md` then applies directly.

## Looking at it

Never ship a screen you have not seen. Render it offscreen and read the image:

```python
os.environ["QT_QPA_PLATFORM"] = "offscreen"   # before QApplication
win = MyWindow(); win.resize(1200, 760); win.show()
app.processEvents(); win.grab().save("shot.png")
```

Offscreen has no wallpaper or real fonts in some setups, so check the fonts resolve, and pass a test
backdrop. Then critique with `critique.md`, using the Operate weights. Test with a bright wallpaper and
a dark one, because adaptive text is where glass breaks. Remember `claude-sandbox-appdata` in memory:
launch through `explorer.exe` to reach real user data.
