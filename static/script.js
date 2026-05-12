// To display predictions, this app has:
// 1. A video that shows a feed from the user's webcam
// 2. A canvas that appears over the video and shows predictions
// When the page loads, a user is asked to give webcam permission.
// After this happens, the model initializes and starts to make predictions
// On the first prediction, an initialiation step happens in detectFrame()
// to prepare the canvas on which predictions are displayed.

// Объект для хранения цветов рамок для каждого класса объектов
var bounding_box_colors = {};

// Уровень уверенности пользователя (по умолчанию 0.6 = 60%)
var user_confidence = 0.6;

// Update the colors in this list to set the bounding box colors
// Список доступных цветов для рамок ограничивающих прямоугольников
var color_choices = [
  "#C7FC00",
  "#FF00FF",
  "#8622FF",
  "#FE0056",
  "#00FFCE",
  "#FF8000",
  "#00B7EB",
  "#FFFF00",
  "#0E7AFE",
  "#FFABAB",
  "#0000FF",
  "#CCCCCC",
];

// Флаг, указывающий, был ли уже отрисован canvas
var canvas_painted = false;
// Получение элемента canvas по его ID
var canvas = document.getElementById("video_canvas");
// Получение 2D контекста для рисования на canvas
var ctx = canvas.getContext("2d");

// Создание экземпляра InferenceEngine из библиотеки inferencejs
const inferEngine = new inferencejs.InferenceEngine();
// Переменная для хранения ID воркера модели
var modelWorkerId = null;


function detectFrame() {
  // On first run, initialize a canvas
  // On all runs, run inference using a video frame
  // For each video frame, draw bounding boxes on the canvas

  // Если модель еще не инициализирована, запрашиваем следующий кадр и выходим
  if (!modelWorkerId) return requestAnimationFrame(detectFrame);

  // Запуск инференса (распознавания) на текущем кадре видео
  inferEngine.infer(modelWorkerId, new inferencejs.CVImage(video)).then(function(predictions) {

    // Если canvas еще не был настроен (первый кадр)
    if (!canvas_painted) {
      // Получаем элемент видео по ID
      var video_start = document.getElementById("video1");

      // Устанавливаем позицию canvas поверх видео
      canvas.top = video_start.top;
      canvas.left = video_start.left;
      canvas.style.top = video_start.top + "px";
      canvas.style.left = video_start.left + "px";
      // Делаем позиционирование абсолютным
      canvas.style.position = "absolute";
      // Показываем видео
      video_start.style.display = "block";
      // Устанавливаем отображение canvas как absolute
      canvas.style.display = "absolute";
      // Устанавливаем флаг, что canvas настроен
      canvas_painted = true;

      // Скрываем элемент загрузки
      var loading = document.getElementById("loading");
      loading.style.display = "none";
    }
    // Запрашиваем следующий кадр для анимации
    requestAnimationFrame(detectFrame);
    // Очищаем canvas перед новой отрисовкой
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    // Если видео существует, рисуем ограничивающие рамки
    if (video) {
      drawBoundingBoxes(predictions, ctx)
    }
  });
}

function drawBoundingBoxes(predictions, ctx) {
  // For each prediction, choose or assign a bounding box color choice,
  // then apply the requisite scaling so bounding boxes appear exactly
  // around a prediction.

  // If you want to do anything with predictions, start from this function.
  // For example, you could display them on the web page, check off items on a list,
  // or store predictions somewhere.

  // Перебираем все предсказания (обнаруженные объекты)
  for (var i = 0; i < predictions.length; i++) {
    // Получаем уверенность текущего предсказания
    var confidence = predictions[i].confidence;

    // Выводим в консоль текущее значение уверенности пользователя
    console.log(user_confidence)

    // Если уверенность ниже порога пользователя — пропускаем этот объект
    if (confidence < user_confidence) {
      continue
    }

    // Если для этого класса уже назначен цвет рамки — используем его
    if (predictions[i].class in bounding_box_colors) {
      ctx.strokeStyle = bounding_box_colors[predictions[i].class];
    } else {
      // Иначе выбираем случайный цвет из списка доступных
      var color =
        color_choices[Math.floor(Math.random() * color_choices.length)];
      ctx.strokeStyle = color;
      // Удаляем выбранный цвет из списка доступных
      color_choices.splice(color_choices.indexOf(color), 1);

      // Сохраняем цвет для этого класса в объект
      bounding_box_colors[predictions[i].class] = color;
    }

    // Сохраняем текущее предсказание в переменную для удобства
    var prediction = predictions[i];
    // Вычисляем координату X левого верхнего угла рамки
    var x = prediction.bbox.x - prediction.bbox.width / 2;
    // Вычисляем координату Y левого верхнего угла рамки
    var y = prediction.bbox.y - prediction.bbox.height / 2;
    // Получаем ширину рамки
    var width = prediction.bbox.width;
    // Получаем высоту рамки
    var height = prediction.bbox.height;

    // Определяем прямоугольник для отрисовки
    ctx.rect(x, y, width, height);

    // Устанавливаем прозрачную заливку
    ctx.fillStyle = "rgba(0, 0, 0, 0)";
    ctx.fill();

    // Устанавливаем цвет обводки (рамки)
    ctx.fillStyle = ctx.strokeStyle;
    // Устанавливаем толщину линии
    ctx.lineWidth = "4";
    // Рисуем прямоугольник (рамку)
    ctx.strokeRect(x, y, width, height);
    // Устанавливаем шрифт для текста метки
    ctx.font = "25px Arial";
    // Выводим текст с названием класса и процентом уверенности над рамкой
    ctx.fillText(prediction.class + " " + Math.round(confidence * 100) + "%", x, y - 10);
  }
}

function webcamInference() {
  // Ask for webcam permissions, then run main application.

  // Показываем индикатор загрузки
  var loading = document.getElementById("loading");
  loading.style.display = "block";

  // Запрашиваем доступ к веб-камере пользователя
  navigator.mediaDevices
    .getUserMedia({ video: { facingMode: "environment" } }) // facingMode: "environment" — используем заднюю камеру на мобильных
    .then(function(stream) {
      // Создаем элемент video
      video = document.createElement("video");
      // Передаем поток видео в элемент
      video.srcObject = stream;
      // Устанавливаем ID для видео
      video.id = "video1";

      // Скрываем видео до готовности потока
      video.style.display = "none";
      // Атрибут для корректной работы на мобильных устройствах
      video.setAttribute("playsinline", "");

      // Вставляем видео после элемента canvas
      document.getElementById("video_canvas").after(video);

      // Когда метаданные видео загружены — запускаем воспроизведение
      video.onloadedmetadata = function() {
        video.play();
      }

      // Когда видео начало воспроизводиться — настраиваем размеры
      video.onplay = function() {
        // Получаем высоту видео
        height = video.videoHeight;
        // Получаем ширину видео
        width = video.videoWidth;

        // scale down video by 0.75 (закомментированная операция масштабирования)

        // Устанавливаем ширину видео в пикселях
        video.width = width;
        // Устанавливаем высоту видео в пикселях
        video.height = height;
        // Устанавливаем CSS ширину 640px
        video.style.width = 640 + "px";
        // Устанавливаем CSS высоту 480px
        video.style.height = 480 + "px";

        // Устанавливаем такие же размеры для canvas
        canvas.style.width = 640 + "px";
        canvas.style.height = 480 + "px";
        canvas.width = width;
        canvas.height = height;

        // Показываем canvas
        document.getElementById("video_canvas").style.display = "block";
      };

      // Устанавливаем масштаб контекста 1:1
      ctx.scale(1, 1);

      // Load the Roboflow model using the publishable_key set in index.html
      // and the model name and version set at the top of this file
      // Запускаем воркер модели Roboflow с указанными параметрами
      inferEngine.startWorker(MODEL_NAME, MODEL_VERSION, publishable_key, [{ scoreThreshold: CONFIDENCE_THRESHOLD }])
        .then((id) => {
          // Сохраняем ID воркера
          modelWorkerId = id;
          // Start inference
          // Запускаем процесс детекции кадров
          detectFrame();
        });
    })
    .catch(function(err) {
      // Выводим ошибку в консоль, если доступ к камере запрещен или произошел сбой
      console.log(err);
    });
}

// Функция для изменения порога уверенности пользователя
function changeConfidence () {
  // Получаем значение из ползунка и делим на 100 (переводим проценты в десятичную дробь)
  user_confidence = document.getElementById("confidence").value / 100;
}

// Добавляем обработчик события на ползунок уверенности
document.getElementById("confidence").addEventListener("input", changeConfidence);

// Запускаем основной процесс инференса с веб-камеры
webcamInference(); 