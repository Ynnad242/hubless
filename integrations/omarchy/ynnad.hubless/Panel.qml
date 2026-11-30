import QtQuick
import QtQuick.Controls
import QtQuick.Layouts
import Quickshell
import Quickshell.Io
import qs.Commons
import qs.Commons as Commons
import qs.Ui
import "Model.js" as Model

// Hubless in the bar: the wireless mouse's battery next to a mouse icon, and a panel listing the Hubless version and
// every device it sees. It only reads the status file Hubless writes while it runs; it never talks to devices itself.
Panel {
  id: root
  moduleName: "ynnad.hubless"
  ipcTarget: "ynnad.hubless"
  manageIpc: false

  readonly property string statusPath: Quickshell.env("XDG_RUNTIME_DIR") + "/hubless/status.json"
  property double nowMs: Date.now()
  property string rawText: ""
  readonly property var status: Model.parse(rawText, nowMs)
  readonly property bool running: status.state === "running"
  readonly property var main: Model.primary(status)
  readonly property bool low: !!main && main.battery !== null && main.battery <= 15 && !main.charging

  readonly property color foreground: bar ? bar.foreground : Commons.Color.foreground
  readonly property color urgent: bar ? bar.urgent : Commons.Color.urgent
  readonly property color dim: Qt.darker(foreground, 1.55)
  readonly property color track: Style.selectedFillFor(foreground, Commons.Color.accent)
  readonly property string fontFamily: bar ? bar.fontFamily : Style.font.family
  property bool cursorActive: false

  implicitWidth: button.implicitWidth
  implicitHeight: button.implicitHeight

  function openHubless() {
    // Hubless allows one copy: starting it again just brings its window up.
    Quickshell.execDetached(["hubless"])
    close()
  }

  onOpenedChanged: if (opened) {
    cursorActive = false
    statusFile.reload()
    Qt.callLater(function() { if (panel.loadedContent) panel.loadedContent.forceActiveFocus() })
  }

  FileView {
    id: statusFile
    path: root.statusPath
    watchChanges: true
    printErrors: false
    onFileChanged: reload()
    onLoaded: root.rawText = text()
    onLoadFailed: root.rawText = ""
  }

  // The file may not exist yet (Hubless not started), and a crashed Hubless leaves an old one behind:
  // look again now and then, and let the clock age the last reading.
  Timer {
    interval: 10000
    running: true
    repeat: true
    triggeredOnStart: true
    onTriggered: {
      root.nowMs = Date.now()
      statusFile.reload()
    }
  }

  ShellIpc {
    target: root.ipcTarget
    function open(): void { root.open() }
    function close(): void { root.close() }
    function toggle(): void { root.toggle() }
    function status(): string { return root.rawText }
  }

  BarIconButton {
    id: button
    anchors.fill: parent
    bar: root.bar
    text: root.main ? Model.glyph(root.main.kind) : Model.glyph("mouse")
    labelText: root.main && root.setting("showPercent", true) && !vertical ? root.main.battery + "%" : ""
    // The percentage gets room of its own on top of the icon's slot, so the gaps to the neighbours stay
    // the same as between any two icons.
    slotSize: Style.bar.iconSlot + (labelText !== "" ? Math.ceil(labelMetrics.advanceWidth) + Style.space(4) : 0)
    opacity: root.running ? 1.0 : 0.55
    foreground: root.low ? root.urgent : root.barForeground
    onPressed: function(buttonCode) {
      if (buttonCode === Qt.RightButton) root.openHubless()
      else root.toggle()
    }
  }

  TextMetrics {
    id: labelMetrics
    font.family: root.fontFamily
    font.pixelSize: Style.bar.iconFont
    text: button.labelText
  }

  KeyboardPanel {
    id: panel
    anchorItem: button
    owner: root
    bar: root.bar
    open: root.opened
    focusTarget: panel.loadedContent
    contentWidth: panel.fittedContentWidth(Style.space(340))
    contentHeight: panel.fittedContentHeight(panel.loadedContentHeight, Style.space(520))

    content: PanelKeyCatcher {
      implicitHeight: column.implicitHeight
      anchors.fill: parent
      onMoveRequested: function(dx, dy) { root.cursorActive = true }
      onActivateRequested: if (root.cursorActive) root.openHubless()
      onCloseRequested: root.close()
      onTabRequested: function(direction) { root.switchPanel(direction) }
      onTextKey: function(t) { if (t === "o" || t === "O") root.openHubless() }

      Flickable {
        id: flick
        anchors.fill: parent
        contentWidth: width
        contentHeight: column.implicitHeight
        clip: true
        boundsBehavior: Flickable.StopAtBounds
        interactive: contentHeight > height
        ScrollBar.vertical: ScrollBar { policy: ScrollBar.AsNeeded }

        Column {
          id: column
          width: flick.width
          spacing: Style.space(12)

          PanelHero {
            id: hero
            width: parent.width
            title: "Hubless"
            meta: !root.running ? "Not running"
              : root.status.update !== "" ? root.status.version + " · " + root.status.update + " ready"
              : root.status.version
            foreground: root.foreground
            fontFamily: root.fontFamily
            iconComponent: Component {
              Text {
                textFormat: Text.PlainText
                text: Model.glyph("mouse")
                color: root.foreground
                font.family: root.fontFamily
                font.pixelSize: Style.font.display
              }
            }
            trailingControl: Component {
              PanelActionButton {
                iconText: "󰏌"
                tooltipText: "Open Hubless"
                bordered: true
                hasCursor: root.cursorActive
                foreground: root.foreground
                fontFamily: root.fontFamily
                onHovered: function(on) { root.cursorActive = on }
                onClicked: root.openHubless()
              }
            }
          }

          PanelSeparator { foreground: root.foreground }

          Text {
            visible: !root.running
            width: parent.width
            textFormat: Text.PlainText
            wrapMode: Text.WordWrap
            text: "Open Hubless to see your devices here. Turn on “Keep running in the tray” in its settings to keep them here after you close it."
            color: root.dim
            font.family: root.fontFamily
            font.pixelSize: Style.font.body
          }

          Text {
            visible: root.running && root.status.devices.length === 0
            width: parent.width
            textFormat: Text.PlainText
            text: "No devices connected"
            color: root.dim
            font.family: root.fontFamily
            font.pixelSize: Style.font.body
            horizontalAlignment: Text.AlignHCenter
          }

          Column {
            visible: root.running && root.status.devices.length > 0
            width: parent.width
            spacing: Style.space(14)

            Repeater {
              model: root.status.devices
              DeviceRow {
                required property var modelData
                width: column.width
                device: modelData
              }
            }
          }
        }
      }
    }
  }

  // One device: icon, name and how it's connected, and its battery as a number and a meter.
  component DeviceRow: Column {
    id: row
    property var device: null
    readonly property bool hasBattery: device && device.battery !== null
    readonly property bool lowBattery: hasBattery && device.battery <= 15 && !device.charging
    spacing: Style.space(6)

    RowLayout {
      width: parent.width
      spacing: Style.space(10)

      Text {
        textFormat: Text.PlainText
        text: Model.glyph(row.device.kind)
        color: row.device.asleep ? root.dim : root.foreground
        font.family: root.fontFamily
        font.pixelSize: Style.font.iconLarge
        Layout.alignment: Qt.AlignVCenter
      }

      ColumnLayout {
        Layout.fillWidth: true
        spacing: Style.space(1)

        Text {
          textFormat: Text.PlainText
          Layout.fillWidth: true
          text: row.device.name
          color: row.device.asleep ? root.dim : root.foreground
          font.family: root.fontFamily
          font.pixelSize: Style.font.body
          font.weight: Font.DemiBold
          elide: Text.ElideRight
        }

        Text {
          textFormat: Text.PlainText
          Layout.fillWidth: true
          text: (row.device.vendor ? row.device.vendor + " · " : "") + Model.detail(row.device)
          color: root.dim
          font.family: root.fontFamily
          font.pixelSize: Style.font.caption
          elide: Text.ElideRight
        }
      }

      Text {
        visible: row.hasBattery
        textFormat: Text.PlainText
        text: row.hasBattery ? Model.batteryGlyph(row.device.battery, row.device.charging) + " " + row.device.battery + "%" : ""
        color: row.lowBattery ? root.urgent : root.foreground
        font.family: root.fontFamily
        font.pixelSize: Style.font.body
        Layout.alignment: Qt.AlignVCenter
      }
    }

    Rectangle {
      visible: row.hasBattery
      width: parent.width
      height: Style.space(4)
      radius: height / 2
      color: root.track

      Rectangle {
        width: row.hasBattery ? parent.width * row.device.battery / 100 : 0
        height: parent.height
        radius: parent.radius
        color: row.lowBattery ? root.urgent : root.foreground
        opacity: row.device.asleep ? 0.4 : 0.85
        Behavior on width { NumberAnimation { duration: Style.duration(180); easing.type: Easing.OutCubic } }
      }
    }
  }
}
