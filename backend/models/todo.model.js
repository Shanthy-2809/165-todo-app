const mongoose = require('mongoose');

// Définition de la structure des tâches
const todoSchema = new mongoose.Schema({
  text: {
    type: String,
    required: true
  },
  date: {
    type: Date,
    default: null
  },
  completed: {
    type: Boolean,
    required: true,
    default: false
  },

  // Référence vers le propriétaire de la tâche
  user_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  }
}, {
  timestamps: false,
  versionKey: false,

  // Conservation du format JSON attendu par le frontend
  toJSON: {
    transform: (doc, ret) => {
      ret.id = ret._id.toString();
      delete ret._id;

      if (ret.date) {
        ret.date = ret.date.toISOString().split('T')[0];
      }

      return ret;
    }
  }
});

// Index textuel pour la recherche de tâches
todoSchema.index({ text: 'text' });

// Création et exportation du modèle Todo
module.exports = mongoose.model('Todo', todoSchema);